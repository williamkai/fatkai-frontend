import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { adminNoteAPI } from '../api'
import type { AdminNotePendingItem, AdminNotePendingQueryParams } from '../types'

const REVIEW_OPERATION_IN_PROGRESS_MSG = '目前有審核操作進行中，請稍後再試'

export interface UseAdminNoteReviewReturn {
  isLoading: Ref<boolean>
  isReviewing: Ref<boolean>
  reviewingNoteId: Ref<number | null>
  list: Ref<AdminNotePendingItem[]>
  total: Ref<number>
  queryParams: AdminNotePendingQueryParams
  fetchData: () => Promise<void>
  changePage: (page: number) => void
  approveNote: (id: number) => Promise<void>
  rejectNote: (id: number) => Promise<void>
}

export function useAdminNoteReview(): UseAdminNoteReviewReturn {
  const isReviewing = ref(false)
  const reviewingNoteId = ref<number | null>(null)

  const { isLoading, list, total, queryParams, fetchData, changePage } = useBaseList<
    AdminNotePendingItem,
    AdminNotePendingQueryParams
  >(adminNoteAPI, { page: 1, per_page: 20 })

  const runReview = async (
    id: number,
    action: (noteId: number) => ReturnType<typeof adminNoteAPI.approve>,
    successMessage: string,
    failureMessage: string,
  ): Promise<void> => {
    if (isReviewing.value) {
      ElMessage.warning(REVIEW_OPERATION_IN_PROGRESS_MSG)
      return
    }

    isReviewing.value = true
    reviewingNoteId.value = id
    try {
      const response = await action(id)
      if (!response.result) {
        ElMessage.error(response.message || failureMessage)
        return
      }
      ElMessage.success(successMessage)
      await fetchData()
    } catch (error) {
      showComposableApiErrorToast(error, failureMessage)
    } finally {
      isReviewing.value = false
      reviewingNoteId.value = null
    }
  }

  const approveNote = (id: number): Promise<void> => {
    return runReview(id, adminNoteAPI.approve, '已核准公開', '核准失敗')
  }

  const rejectNote = async (id: number): Promise<void> => {
    try {
      await ElMessageBox.confirm(
        '確定要駁回這篇筆記的公開申請嗎？系統不會記錄駁回原因。',
        '確認操作',
      )
    } catch {
      return
    }
    await runReview(id, adminNoteAPI.reject, '已駁回申請', '駁回失敗')
  }

  onMounted(() => {
    void fetchData()
  })

  return {
    isLoading,
    isReviewing,
    reviewingNoteId,
    list,
    total,
    queryParams,
    fetchData,
    changePage,
    approveNote,
    rejectNote,
  }
}
