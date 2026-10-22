/**
 * 各模組「離線同步開關」：純本機 UI 偏好，決定 App 是否嘗試對該模組的本機草稿發起同步。
 * 不判斷伺服器權限（那是後端 403 的責任），也不送後端——純裝置端設定。
 * 之後 Note／WorkoutSession／DietLog 等 pilot 陸續加入時，只需在畫面上多列一個模組即可。
 */
import { SystemModuleCode } from '@/core/types'

function defaultEnabledModules(): Partial<Record<SystemModuleCode, boolean>> {
  return {
    // 體態／飲食／健身／記帳理財都要先讓使用者在同步偏好精靈裡選過（見
    // features/onboarding/useSyncPreferenceOnboarding.ts）才會真的開始同步，預設一律關閉，
    // 避免使用者都還沒選完，背景同步就已經先把資料拉下來了。
    [SystemModuleCode.BODY_METRIC]: false,
    [SystemModuleCode.DIET_LOG]: false,
    [SystemModuleCode.WORKOUT_LOG]: false,
    [SystemModuleCode.FINANCE]: false,
    // Food/Exercise 目錄快取是公開 wiki 資料、不涉及個人隱私，也不在精靈的詢問範圍內，維持一律預設開啟。
    [SystemModuleCode.FOOD_LIB]: true,
    [SystemModuleCode.EXERCISE_LIB]: true,
  }
}

/** 食物庫／動作庫是 Wiki 公開協作目錄（後端 ADR-0003），沒有同步開關：一律視為開啟（CAT-SW）。 */
const ALWAYS_SYNCED_MODULES: ReadonlySet<SystemModuleCode> = new Set([
  SystemModuleCode.FOOD_LIB,
  SystemModuleCode.EXERCISE_LIB,
])

export const useSyncSettingsStore = defineStore(
  'syncSettings',
  () => {
    const enabledModules = ref<Partial<Record<SystemModuleCode, boolean>>>(defaultEnabledModules())

    // 即使 persist 舊值為 false（舊版曾可手動關閉），目錄模組讀取時也強制回傳 true
    const isSyncEnabled = (moduleCode: SystemModuleCode): boolean =>
      ALWAYS_SYNCED_MODULES.has(moduleCode) || (enabledModules.value[moduleCode] ?? true)

    const setSyncEnabled = (moduleCode: SystemModuleCode, enabled: boolean): void => {
      if (ALWAYS_SYNCED_MODULES.has(moduleCode)) return
      enabledModules.value[moduleCode] = enabled
    }

    /** 換裝置使用者時呼叫（見 offline/storage/localMirrorOwnership.ts）：這是純本機偏好，換人要回到預設值。 */
    const resetToDefaults = (): void => {
      enabledModules.value = defaultEnabledModules()
    }

    return {
      enabledModules,
      isSyncEnabled,
      setSyncEnabled,
      resetToDefaults,
    }
  },
  {
    persist: {
      pick: ['enabledModules'],
    },
  },
)
