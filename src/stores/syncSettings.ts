/**
 * 各模組「離線同步開關」：純本機 UI 偏好，決定 App 是否嘗試對該模組的本機草稿發起同步。
 * 不判斷伺服器權限（那是後端 403 的責任），也不送後端——純裝置端設定。
 * 之後 Note／WorkoutSession／DietLog 等 pilot 陸續加入時，只需在畫面上多列一個模組即可。
 */
import { SystemModuleCode } from '@/core/types'

export const useSyncSettingsStore = defineStore(
  'syncSettings',
  () => {
    const enabledModules = ref<Partial<Record<SystemModuleCode, boolean>>>({
      [SystemModuleCode.BODY_METRIC]: true,
      // Finance 預設關閉：這是隱私優先的 Local-Only 模組，同步是使用者要主動選擇的行為，
      // 不能像其他模組一樣預設開啟（見 useFinanceAccessMode.ts）。
      [SystemModuleCode.FINANCE]: false,
    })

    const isSyncEnabled = (moduleCode: SystemModuleCode): boolean =>
      enabledModules.value[moduleCode] ?? true

    const setSyncEnabled = (moduleCode: SystemModuleCode, enabled: boolean): void => {
      enabledModules.value[moduleCode] = enabled
    }

    return {
      enabledModules,
      isSyncEnabled,
      setSyncEnabled,
    }
  },
  {
    persist: {
      pick: ['enabledModules'],
    },
  },
)
