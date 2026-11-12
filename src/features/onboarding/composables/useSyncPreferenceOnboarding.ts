import type { ComputedRef, Ref } from 'vue'

import { MODULE_NAME_MAP } from '@/config/modules'
import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import { checkAndSyncAllModules } from '@/offline/sync/syncOrchestrator'
import { SystemModuleCode } from '@/core/types'
import { consumePendingShopCheckout, SHOP_CHECKOUT_PATH } from '@/core/utils/pendingShopCheckout'
import { useLocalMirrorPreferenceStore } from '@/stores/localMirrorPreference'

/** 只問這 4 個有本地優先讀寫機制的模組；食物庫／動作庫沒有使用者同步開關，永遠背景同步（公開 Wiki 目錄快取），不獨立詢問 */
const ASKED_MODULES: SystemModuleCode[] = [
  SystemModuleCode.BODY_METRIC,
  SystemModuleCode.DIET_LOG,
  SystemModuleCode.WORKOUT_LOG,
  SystemModuleCode.FINANCE,
]

export interface SyncPreferenceModuleRow {
  code: SystemModuleCode
  label: string
  hasModulePermission: ComputedRef<boolean>
  /** 畫面上切換開關只改這個草稿值，按下「完成設定」才會真的寫回 syncSettingsStore 並觸發同步 */
  isSyncEnabled: Ref<boolean>
  setSyncEnabled: (enabled: boolean) => void
}

export interface UseSyncPreferenceOnboardingReturn {
  modules: SyncPreferenceModuleRow[]
  finish: () => void
}

export function useSyncPreferenceOnboarding(): UseSyncPreferenceOnboardingReturn {
  const router = useRouter()
  const localMirrorPreferenceStore = useLocalMirrorPreferenceStore()

  /**
   * 每個模組各自的即時 store 存取（含 commit 用的 setSyncEnabled）+ 一個獨立的草稁 ref。
   * `syncSettingsStore` 現在預設全部關閉，畫面上切開關只改草稿，不會提前觸發背景同步——
   * 不然使用者都還沒按「完成設定」，資料就已經被拉下來了，等於精靈白問。
   */
  const entries = ASKED_MODULES.map((code) => {
    const {
      hasModulePermission,
      isSyncEnabled,
      setSyncEnabled: commitSyncEnabled,
    } = useModuleSyncMode(code)
    const draftEnabled = ref(isSyncEnabled.value)
    return { code, hasModulePermission, draftEnabled, commitSyncEnabled }
  })

  const modules: SyncPreferenceModuleRow[] = entries.map((entry) => ({
    code: entry.code,
    label: MODULE_NAME_MAP[entry.code],
    hasModulePermission: entry.hasModulePermission,
    isSyncEnabled: entry.draftEnabled,
    setSyncEnabled: (enabled: boolean) => {
      entry.draftEnabled.value = enabled
    },
  }))

  const finish = (): void => {
    for (const entry of entries) {
      entry.commitSyncEnabled(entry.draftEnabled.value)
    }
    localMirrorPreferenceStore.completeSyncPreferenceOnboarding()
    // 使用者剛選完各模組同步開關，本機鏡像可能還是空的（第一次登入這台裝置）：
    // 立刻補一次跨模組同步檢查，否則要等下次重新整理或斷線恢復才會自動拉資料下來。
    void checkAndSyncAllModules().catch((error) => {
      console.warn(
        '[onboarding] 同步偏好設定完成後的同步檢查失敗，稍後可透過各模組頁面手動同步',
        error,
      )
      // 使用者已被導向首頁，只有 console 看不到失敗：提示一次。伺服器連不上時已標記不可用，
      // 背景會自動重試；也可到「個人設定 → 同步」手動同步
      ElMessage.warning('初次同步沒有成功，稍後會自動重試，也可到個人設定手動同步')
    })
    // 被登入守衛從結帳頁擋下的人，完成同步偏好後回到結帳；其餘維持回首頁
    void router.push(consumePendingShopCheckout() ? { path: SHOP_CHECKOUT_PATH } : { name: 'home' })
  }

  return { modules, finish }
}
