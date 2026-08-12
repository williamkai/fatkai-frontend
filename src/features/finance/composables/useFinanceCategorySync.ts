/**
 * Category（僅使用者自訂分類）的背景同步骨架，比照 `useFinanceAccountSync.ts`。
 */
import {
  useMirrorSyncLocalOnly,
  type UseMirrorSyncLocalOnlyReturn,
} from '@/core/offline/useMirrorSyncLocalOnly'
import { listPending, setStatus } from '../offline/categoryRepository'
import { pushAllPendingCategories } from '../offline/pushQueue'
import { syncCategoryFromServer } from '../offline/pullSync'
import type { FinanceCategoryMirrorRecord } from '../offline/types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export type UseFinanceCategorySyncReturn = UseMirrorSyncLocalOnlyReturn<FinanceCategoryMirrorRecord>

export function useFinanceCategorySync(): UseFinanceCategorySyncReturn {
  const accessMode = useFinanceAccessMode()

  return useMirrorSyncLocalOnly({
    listPending,
    setStatus,
    pushAllPending: pushAllPendingCategories,
    syncFromServer: syncCategoryFromServer,
    isLocalOnly: accessMode.isLocalOnly,
  })
}
