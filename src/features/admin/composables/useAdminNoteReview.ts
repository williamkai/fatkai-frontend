import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { adminNoteAPI } from '../api'
import type {
  AdminNoteListItem,
  AdminNotePendingQueryParams,
  AdminNoteReviewDetail,
} from '../types'

const REVIEW_OPERATION_IN_PROGRESS_MSG = '目前有審核操作進行中，請稍後再試'

export interface UseAdminNoteReviewReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  isReviewing: Ref<boolean>
  reviewingNoteId: Ref<number | null>
  list: Ref<AdminNoteListItem[]>
  detail: Ref<AdminNoteReviewDetail | null>
  isDetailVisible: Ref<boolean>
  isLoadingDetail: Ref<boolean>
  total: Ref<number>
  queryParams: AdminNotePendingQueryParams
  fetchData: () => Promise<void>
  changePage: (page: number) => void
  openDetail: (id: number) => Promise<void>
  closeDetail: () => void
  /** 回傳是否核准成功（供全文對話框決定是否關閉） */
  approveNote: (id: number) => Promise<boolean>
  /** 回傳是否駁回成功；使用者取消確認或失敗皆為 false */
  rejectNote: (id: number) => Promise<boolean>
}

export function useAdminNoteReview(): UseAdminNoteReviewReturn {
  const isReviewing = ref(false)
  const detail = ref<AdminNoteReviewDetail | null>(null)
  const isDetailVisible = ref(false)
  const isLoadingDetail = ref(false)
  const detailGuard = useAsyncGuard()
  const reviewingNoteId = ref<number | null>(null)

  const { isLoading, loadError, list, total, queryParams, fetchData, changePage } = useBaseList<
    AdminNoteListItem,
    AdminNotePendingQueryParams
  >(adminNoteAPI, { page: 1, per_page: 20 })

  const runReview = async (
    id: number,
    action: (noteId: number) => ReturnType<typeof adminNoteAPI.approve>,
    successMessage: string,
    failureMessage: string,
  ): Promise<boolean> => {
    if (isReviewing.value) {
      ElMessage.warning(REVIEW_OPERATION_IN_PROGRESS_MSG)
      return false
    }

    isReviewing.value = true
    reviewingNoteId.value = id
    try {
      const response = await action(id)
      if (!response.result) {
        ElMessage.error(response.message || failureMessage)
        return false
      }
      ElMessage.success(successMessage)
      if (detail.value?.id === id) closeDetail()
      await fetchData()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, failureMessage)
      return false
    } finally {
      isReviewing.value = false
      reviewingNoteId.value = null
    }
  }

  const closeDetail = (): void => {
    isDetailVisible.value = false
    detail.value = null
  }

  const openDetail = async (id: number): Promise<void> => {
    isLoadingDetail.value = true
    let isLatestRequest = false
    try {
      const result = await detailGuard.run(() => adminNoteAPI.getPending(id))
      isLatestRequest = result.ok
      if (!result.ok) return
      const response = result.value
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '載入筆記全文失敗')
        return
      }
      detail.value = response.data
      isDetailVisible.value = true
    } catch (error) {
      isLatestRequest = true
      showComposableApiErrorToast(error, '載入筆記全文失敗')
    } finally {
      if (isLatestRequest) isLoadingDetail.value = false
    }
  }

  const approveNote = (id: number): Promise<boolean> => {
    return runReview(id, adminNoteAPI.approve, '已核准公開', '核准失敗')
  }

  const rejectNote = async (id: number): Promise<boolean> => {
    try {
      await ElMessageBox.confirm(
        '確定要駁回這篇筆記的公開申請嗎？系統不會記錄駁回原因。',
        '確認操作',
      )
    } catch {
      return false
    }
    return runReview(id, adminNoteAPI.reject, '已駁回申請', '駁回失敗')
  }

  onMounted(() => {
    void fetchData()
  })

  return {
    isLoading,
    loadError,
    isReviewing,
    reviewingNoteId,
    list,
    detail,
    isDetailVisible,
    isLoadingDetail,
    total,
    queryParams,
    fetchData,
    changePage,
    openDetail,
    closeDetail,
    approveNote,
    rejectNote,
  }
}
