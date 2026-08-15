/**
 * Transaction 的背景同步骨架，比照 `useFinanceBudgetSync.ts`。
 */
import {
  useMirrorSyncLocalOnly,
  type UseMirrorSyncLocalOnlyReturn,
} from '@/core/offline/useMirrorSyncLocalOnly'
import { listPending, setStatus } from '../offline/transactionRepository'
import { pushAllPendingTransactions } from '../offline/pushQueue'
import { syncTransactionFromServer } from '../offline/pullSync'
import type { FinanceTransactionMirrorRecord } from '../offline/types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export type UseFinanceTransactionSyncReturn =
  UseMirrorSyncLocalOnlyReturn<FinanceTransactionMirrorRecord>

export function useFinanceTransactionSync(): UseFinanceTransactionSyncReturn {
  const accessMode = useFinanceAccessMode()

  return useMirrorSyncLocalOnly({
    listPending,
    setStatus,
    pushAllPending: pushAllPendingTransactions,
    syncFromServer: syncTransactionFromServer,
    isLocalOnly: accessMode.isLocalOnly,
  })
}
