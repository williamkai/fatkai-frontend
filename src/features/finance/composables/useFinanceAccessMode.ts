import type { ComputedRef, Ref } from 'vue'

import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import { SystemModuleCode } from '@/core/types'
import { backfillPushToServer } from '../offline/backfillPush'
import { pushAllPendingFinance } from '../offline/pushQueue'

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
  /** 從 Local-Only 切到同步時，正在整批回填本機既有資料到伺服器 */
  isBackfilling: Ref<boolean>
  /** 開啟同步的唯一入口：切開關＋（原為 Local-Only 時）回填＋成功/失敗回饋一次完成 */
  toggleSyncWithBackfill: (enabled: boolean) => Promise<void>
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

  const isBackfilling = ref(false)

  const toggleSyncWithBackfill = async (enabled: boolean): Promise<void> => {
    const wasLocalOnly = isLocalOnly.value
    setSyncEnabled(enabled)
    if (!enabled || !wasLocalOnly) return

    isBackfilling.value = true
    try {
      const result = await backfillPushToServer()
      // backfillPushToServer() 只處理「從沒推送過」的全新紀錄（serverId 為 null）；已經同步過但
      // 在 Local-Only 期間被改過/刪過的紀錄（pending_update／pending_delete）不在它的範圍內，
      // 要另外呼叫 pushAllPendingFinance() 補推，否則畫面顯示「已同步成功」但這些異動其實從未
      // 送達伺服器（見 M-FINANCE-03）。
      const { networkDown } = await pushAllPendingFinance()
      if (result.failed > 0 || networkDown) {
        const pushedTotal =
          result.pushedAccounts +
          result.pushedCategories +
          result.pushedBudgets +
          result.pushedGoals +
          result.pushedTransactions
        const failedNote = networkDown
          ? `${result.failed} 筆失敗、部分異動因斷線尚未送出`
          : `${result.failed} 筆失敗`
        ElMessage.warning(`已推送 ${pushedTotal} 筆，${failedNote}（稍後可重新整理頁面再試一次）`)
      } else {
        ElMessage.success('本機記帳資料已同步到伺服器')
      }
    } finally {
      isBackfilling.value = false
    }
  }

  return {
    mode,
    hasModulePermission,
    isLocalOnly,
    isSyncEnabled,
    shouldReadLocalMirror,
    setSyncEnabled,
    isBackfilling,
    toggleSyncWithBackfill,
  }
}
