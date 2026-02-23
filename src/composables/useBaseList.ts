import { ref, reactive } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
// 1. 引入全域定義的型別
import type { ApiResponse, PaginatedData } from '@/utils/types'

// 2. 定義 API 介面
// T: 資料實體 (如 FoodItem)
// P: 查詢參數 (如 FoodQueryParams)
export interface BaseApi<T, P> {
  // list 回傳的是 ApiResponse，裡面的 data 是 PaginatedData<T>
  list: (params: P) => Promise<ApiResponse<PaginatedData<T>>>
  delete?: (id: number) => Promise<ApiResponse<unknown>>
}

export function useBaseList<T, P extends object>(api: BaseApi<T, P>, initialParams: P) {
  const isLoading = ref(false)
  const list = ref<T[]>([])
  const total = ref(0)

  // 斷言 queryParams 為 P 型別
  const queryParams = reactive<P>({ ...initialParams }) as P

  const fetchData = async () => {
    isLoading.value = true
    try {
      // 呼叫 API
      const res = await api.list(queryParams)
      console.log('API Response:', res)

      if (res.result) {
        // 因為我們用了 PaginatedData<T>，TypeScript 這裡會自動提示有 items 和 pagination
        list.value = res.data.items
        total.value = res.data.total
      }
    } catch (error) {
      console.error(error)
      ElMessage.error('載入失敗')
      list.value = []
      total.value = 0
    } finally {
      isLoading.value = false
    }
  }

  const handleSearch = () => {
    if ('page' in queryParams) {
      ;(queryParams as unknown as { page: number }).page = 1
    }
    fetchData()
  }

  const changePage = (p: number) => {
    if ('page' in queryParams) {
      ;(queryParams as unknown as { page: number }).page = p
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
      if (onError) onError(err)
      else console.error(err)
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
