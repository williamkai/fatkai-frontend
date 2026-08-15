/**
 * Budget 的背景同步骨架，比照 `useFinanceAccountSync.ts`。
 */
import {
  useMirrorSyncLocalOnly,
  type UseMirrorSyncLocalOnlyReturn,
} from '@/core/offline/useMirrorSyncLocalOnly'
import { listPending, setStatus } from '../offline/budgetRepository'
import { pushAllPendingBudgets } from '../offline/pushQueue'
import { syncBudgetFromServer } from '../offline/pullSync'
import type { FinanceBudgetMirrorRecord } from '../offline/types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export type UseFinanceBudgetSyncReturn = UseMirrorSyncLocalOnlyReturn<FinanceBudgetMirrorRecord>

export function useFinanceBudgetSync(): UseFinanceBudgetSyncReturn {
  const accessMode = useFinanceAccessMode()

  return useMirrorSyncLocalOnly({
    listPending,
    setStatus,
    pushAllPending: pushAllPendingBudgets,
    syncFromServer: syncBudgetFromServer,
    isLocalOnly: accessMode.isLocalOnly,
  })
}
