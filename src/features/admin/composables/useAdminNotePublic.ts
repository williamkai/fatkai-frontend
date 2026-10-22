import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { adminNoteAPI } from '../api'
import type { AdminNoteListItem, AdminNotePublicQueryParams } from '../types'

const TAKEDOWN_OPERATION_IN_PROGRESS_MSG = '目前有下架操作進行中，請稍後再試'

export interface UseAdminNotePublicReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  isTakingDown: Ref<boolean>
  takingDownNoteId: Ref<number | null>
  list: Ref<AdminNoteListItem[]>
  total: Ref<number>
  queryParams: AdminNotePublicQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  takeDownNote: (id: number) => Promise<void>
}

export function useAdminNotePublic(): UseAdminNotePublicReturn {
  const isTakingDown = ref(false)
  const takingDownNoteId = ref<number | null>(null)

  const { isLoading, loadError, list, total, queryParams, fetchData, handleSearch, changePage } =
    useBaseList<AdminNoteListItem, AdminNotePublicQueryParams>(
      { list: adminNoteAPI.listPublic },
      { page: 1, per_page: 20, keyword: '' },
    )

  const takeDownNote = async (id: number): Promise<void> => {
    if (isTakingDown.value) {
      ElMessage.warning(TAKEDOWN_OPERATION_IN_PROGRESS_MSG)
      return
    }

    try {
      await ElMessageBox.confirm(
        '確定要將這篇筆記直接下架（改為不公開）嗎？此動作會立即生效。',
        '確認操作',
        { type: 'warning' },
      )
    } catch {
      return
    }

    isTakingDown.value = true
    takingDownNoteId.value = id
    try {
      const response = await adminNoteAPI.takedown(id)
      if (!response.result) {
        ElMessage.error(response.message || '下架失敗')
        return
      }
      ElMessage.success('已下架，該筆記不再公開')
      await fetchData()
    } catch (error) {
      showComposableApiErrorToast(error, '下架失敗')
    } finally {
      isTakingDown.value = false
      takingDownNoteId.value = null
    }
  }

  onMounted(() => {
    void fetchData()
  })

  return {
    isLoading,
    loadError,
    isTakingDown,
    takingDownNoteId,
    list,
    total,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    takeDownNote,
  }
}
