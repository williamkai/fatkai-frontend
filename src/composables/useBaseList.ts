/**
 * 跨功能列表頁共用：分頁查詢、刪除確認、錯誤 toast；各 feature 的 list API 需符合 `BaseApi` 形狀。
 */
import type { Ref } from 'vue'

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

export interface UseBaseListReturn<T, P extends BasePaginationParams> {
  isLoading: Ref<boolean>
  /** 最近一次載入失敗（已由 toast 提示）；view 以此區分「載入失敗」與「沒有資料」並提供重試 */
  loadError: Ref<boolean>
  list: Ref<T[]>
  total: Ref<number>
  queryParams: P
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (p: number) => void
  handleDelete: (
    id: number,
    confirmMsg?: string,
    onError?: (err: unknown) => void,
  ) => Promise<boolean>
}

export function useBaseList<T, P extends BasePaginationParams>(
  api: BaseApi<T, P>,
  initialParams: P,
): UseBaseListReturn<T, P> {
  const isLoading = ref(false)
  const loadError = ref(false)
  // 泛型 T 經 ref 會被 UnwrapRef 放寬，需斷言才能對齊 UseBaseListReturn
  const list = ref([]) as Ref<T[]>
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
        loadError.value = false
      } else {
        loadError.value = true
        ElMessage.error(res.message || '載入失敗')
      }
    } catch (error: unknown) {
      if (gen !== fetchGen) return
      list.value = []
      total.value = 0
      loadError.value = true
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
  ): Promise<boolean> => {
    if (!api.delete) return false
    return confirmAndDelete(
      async () => {
        const response = await api.delete!(id)
        if (!response.result) {
          ElMessage.error(response.message || '刪除失敗')
          return false
        }
        return true
      },
      {
        message: confirmMsg,
        title: '警告',
        successMessage: '刪除成功',
        afterSuccess: () => {
          // 刪掉當頁最後一筆時退回上一頁，避免停在空頁
          if (list.value.length <= 1 && queryParams.page !== undefined && queryParams.page > 1) {
            queryParams.page -= 1
          }
          void fetchData()
        },
        onError,
      },
    )
  }

  return {
    isLoading,
    loadError,
    list,
    total,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    handleDelete,
  }
}
