/**
 * Budget 的背景同步骨架，比照 `useFinanceAccountSync.ts`。
 */
import { useMirrorSyncLocalOnly, type UseMirrorSyncLocalOnlyReturn } from './useMirrorSyncLocalOnly'
import { listPending, setStatus } from '../offline/budgetRepository'
import { pushAllPendingFinance } from '../offline/pushQueue'
import { syncBudgetFromServer } from '../offline/pullSync'
import type { FinanceBudgetMirrorRecord } from '../offline/types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export type UseFinanceBudgetSyncReturn = UseMirrorSyncLocalOnlyReturn<FinanceBudgetMirrorRecord>

export function useFinanceBudgetSync(): UseFinanceBudgetSyncReturn {
  const accessMode = useFinanceAccessMode()

  return useMirrorSyncLocalOnly({
    listPending,
    setStatus,
    // 推整個 finance：分類刪除、帳戶封存要排在其他子項目之後才送得出去，見 pushAllPendingFinance
    pushAllPending: pushAllPendingFinance,
    syncFromServer: syncBudgetFromServer,
    isLocalOnly: accessMode.isLocalOnly,
  })
}
