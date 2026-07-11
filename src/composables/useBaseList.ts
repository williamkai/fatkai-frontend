/**
 * 跨功能列表頁共用：分頁查詢、刪除確認、錯誤 toast；各 feature 的 list API 需符合 `BaseApi` 形狀。
 */
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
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

  /** latest-wins：快速換頁／搜尋時丟棄過期回應 */
  let fetchGen = 0

  const fetchData = async () => {
    const gen = ++fetchGen
    isLoading.value = true
    try {
      const res = await api.list(queryParams)

      if (gen !== fetchGen) return
      if (res.result) {
        list.value = res.data.items
        total.value = res.data.total
      }
    } catch (error: unknown) {
      if (gen !== fetchGen) return
      list.value = []
      total.value = 0
      showComposableApiErrorToast(error, '載入失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      if (gen === fetchGen) isLoading.value = false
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
  }

  const handleDelete = async (
    id: number,
    confirmMsg = '確定要刪除嗎？',
    onError?: (err: unknown) => void,
  ) => {
    if (!api.delete) return
    await confirmAndDelete(
      async () => {
        await api.delete!(id)
      },
      {
        message: confirmMsg,
        title: '警告',
        successMessage: '刪除成功',
        afterSuccess: () => {
          void fetchData()
        },
        onError,
      },
    )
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
