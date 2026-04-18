/**
 * 跨功能列表頁共用：分頁查詢、刪除確認、錯誤 toast；各 feature 的 list API 需符合 `BaseApi` 形狀。
 */
import { showComposableApiErrorToast } from '@/core/appErrorFeedback'
import { defaultMessageBoxConfirmDeleteOptions } from '@/core/messageBoxDefaults'
import type { ApiResponse, PaginatedData } from '@/core/types'

export interface BasePaginationParams {
  page?: number
  // 未來若有其他通用參數（例如 size, limit, sort_by）可在此擴充
}

export interface BaseApi<T, P> {
  list: (params: P) => Promise<ApiResponse<PaginatedData<T>>>
  delete?: (id: number) => Promise<ApiResponse<unknown>>
}

export function useBaseList<T, P extends BasePaginationParams>(
  api: BaseApi<T, P>,
  initialParams: P,
) {
  const isLoading = ref(false)
  const list = ref<T[]>([])
  const total = ref(0)

  const queryParams = reactive<P>({ ...initialParams }) as P

  const fetchData = async () => {
    isLoading.value = true
    try {
      const res = await api.list(queryParams)

      if (res.result) {
        list.value = res.data.items
        total.value = res.data.total
      }
    } catch (error: unknown) {
      list.value = []
      total.value = 0
      showComposableApiErrorToast(error, '載入失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      isLoading.value = false
    }
  }

  const handleSearch = () => {
    if (queryParams.page !== undefined) {
      queryParams.page = 1
    }
    fetchData()
  }

  const changePage = (p: number) => {
    if (queryParams.page !== undefined) {
      queryParams.page = p
    }
    fetchData()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDelete = async (
    id: number,
    confirmMsg = '確定要刪除嗎？',
    onError?: (err: unknown) => void,
  ) => {
    if (!api.delete) return
    try {
      await ElMessageBox.confirm(confirmMsg, '警告', {
        ...defaultMessageBoxConfirmDeleteOptions(),
      })
      await api.delete(id)
      ElMessage.success('刪除成功')
      fetchData()
    } catch (err: unknown) {
      if (err === 'cancel') return

      if (onError) {
        onError(err)
      } else {
        showComposableApiErrorToast(err, '刪除失敗')
      }
    }
  }

  return {
    isLoading,
    list,
    total,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    handleDelete,
  }
}
