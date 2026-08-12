/**
 * Goal 的背景同步骨架，比照 `useFinanceBudgetSync.ts`。
 */
import {
  useMirrorSyncLocalOnly,
  type UseMirrorSyncLocalOnlyReturn,
} from '@/core/offline/useMirrorSyncLocalOnly'
import { listPending, setStatus } from '../offline/goalRepository'
import { pushAllPendingGoals } from '../offline/pushQueue'
import { syncGoalFromServer } from '../offline/pullSync'
import type { FinanceGoalMirrorRecord } from '../offline/types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export type UseFinanceGoalSyncReturn = UseMirrorSyncLocalOnlyReturn<FinanceGoalMirrorRecord>

export function useFinanceGoalSync(): UseFinanceGoalSyncReturn {
  const accessMode = useFinanceAccessMode()

  return useMirrorSyncLocalOnly({
    listPending,
    setStatus,
    pushAllPending: pushAllPendingGoals,
    syncFromServer: syncGoalFromServer,
    isLocalOnly: accessMode.isLocalOnly,
  })
}
