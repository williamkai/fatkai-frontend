/**
 * Goal 的背景同步骨架，比照 `useFinanceBudgetSync.ts`。
 */
import { useMirrorSyncLocalOnly, type UseMirrorSyncLocalOnlyReturn } from './useMirrorSyncLocalOnly'
import { listPending, setStatus } from '../offline/goalRepository'
import { pushAllPendingFinance } from '../offline/pushQueue'
import { syncGoalFromServer } from '../offline/pullSync'
import type { FinanceGoalMirrorRecord } from '../offline/types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export type UseFinanceGoalSyncReturn = UseMirrorSyncLocalOnlyReturn<FinanceGoalMirrorRecord>

export function useFinanceGoalSync(): UseFinanceGoalSyncReturn {
  const accessMode = useFinanceAccessMode()

  return useMirrorSyncLocalOnly({
    listPending,
    setStatus,
    // 推整個 finance：分類刪除、帳戶封存要排在其他子項目之後才送得出去，見 pushAllPendingFinance
    pushAllPending: pushAllPendingFinance,
    syncFromServer: syncGoalFromServer,
    isLocalOnly: accessMode.isLocalOnly,
  })
}
