import { AppError } from '@/core/errors'
import type { ApiResponse, PaginatedData } from '@/core/types'
export interface BaseApi<T, P> {
  list: (params: P) => Promise<ApiResponse<PaginatedData<T>>>
  delete?: (id: number) => Promise<ApiResponse<unknown>>
}

export function useBaseList<T, P extends object>(api: BaseApi<T, P>, initialParams: P) {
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
    } catch (error) {
      list.value = []
      total.value = 0
      if (error instanceof AppError && !error.handled) {
        if (error.code === 'RES_NOT_FOUND') return
        ElMessage.error('載入失敗')
      }
    } finally {
      isLoading.value = false
    }
  }

  const handleSearch = () => {
    if ('page' in queryParams) {
      ;(queryParams as P & { page: number }).page = 1
    }
    fetchData()
  }

  const changePage = (p: number) => {
    if ('page' in queryParams) {
      ;(queryParams as P & { page: number }).page = p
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
        type: 'warning',
        confirmButtonText: '刪除',
        cancelButtonText: '取消',
        center: true,
      })
      await api.delete(id)
      ElMessage.success('刪除成功')
      fetchData()
    } catch (err: unknown) {
      if (err === 'cancel') return

      if (onError) {
        onError(err)
      } else if (err instanceof AppError && !err.handled) {
        ElMessage.error('刪除失敗')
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
