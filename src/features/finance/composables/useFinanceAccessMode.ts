import type { ComputedRef } from 'vue'

import { useModuleSyncMode } from '@/core/offline/useModuleSyncMode'
import { SystemModuleCode } from '@/core/types'

/**
 * - `local_only_forced`：沒有 FINANCE 模組權限（多數使用者的預設狀態，FINANCE 不在
 *   DEFAULT_ACTIVE_MODULES 內）。資料只存本機 Dexie，完全不打後端 API。
 * - `local_only_by_choice`：有權限，但使用者自己選擇不同步（syncSettings 開關關閉，
 *   Finance 預設就是關閉，見 stores/syncSettings.ts）。同樣完全走本機。
 * - `synced`：有權限且使用者主動開啟同步。走既有的線上 API 路徑，行為與同步前完全一致。
 */
export type FinanceAccessMode = 'local_only_forced' | 'local_only_by_choice' | 'synced'

export interface UseFinanceAccessModeReturn {
  mode: ComputedRef<FinanceAccessMode>
  hasModulePermission: ComputedRef<boolean>
  isLocalOnly: ComputedRef<boolean>
  isSyncEnabled: ComputedRef<boolean>
  /** 未同步強制走本地；已同步時才看全域裝置讀取偏好（PWA standalone／使用者手動選本機優先）。
   *  Account／Category／Budget／Goal／Transaction 五個子項目都已接上這個旗標。 */
  shouldReadLocalMirror: ComputedRef<boolean>
  setSyncEnabled: (enabled: boolean) => void
}

/** 薄封裝：Finance 是 `useModuleSyncMode` 廣義化前的第一個消費者，行為完全對齊 */
export function useFinanceAccessMode(): UseFinanceAccessModeReturn {
  const {
    mode,
    hasModulePermission,
    isLocalOnly,
    isSyncEnabled,
    shouldReadLocalMirror,
    setSyncEnabled,
  } = useModuleSyncMode(SystemModuleCode.FINANCE)

  return {
    mode,
    hasModulePermission,
    isLocalOnly,
    isSyncEnabled,
    shouldReadLocalMirror,
    setSyncEnabled,
  }
}
