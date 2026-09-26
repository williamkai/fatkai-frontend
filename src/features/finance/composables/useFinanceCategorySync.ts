/**
 * Category（僅使用者自訂分類）的背景同步骨架，比照 `useFinanceAccountSync.ts`。
 */
import { useMirrorSyncLocalOnly, type UseMirrorSyncLocalOnlyReturn } from './useMirrorSyncLocalOnly'
import { listPending, setStatus } from '../offline/categoryRepository'
import { pushAllPendingFinance } from '../offline/pushQueue'
import { syncCategoryFromServer } from '../offline/pullSync'
import type { FinanceCategoryMirrorRecord } from '../offline/types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export type UseFinanceCategorySyncReturn = UseMirrorSyncLocalOnlyReturn<FinanceCategoryMirrorRecord>

export function useFinanceCategorySync(): UseFinanceCategorySyncReturn {
  const accessMode = useFinanceAccessMode()

  return useMirrorSyncLocalOnly({
    listPending,
    setStatus,
    // 推整個 finance：分類刪除、帳戶封存要排在其他子項目之後才送得出去，見 pushAllPendingFinance
    pushAllPending: pushAllPendingFinance,
    syncFromServer: syncCategoryFromServer,
    isLocalOnly: accessMode.isLocalOnly,
  })
}
