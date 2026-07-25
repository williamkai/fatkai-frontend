import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeTransactionAPI } from '../api'
import type {
  CreateTransactionData,
  TransactionItem,
  TransactionQueryParams,
  UpdateTransactionData,
} from '../types'

export interface UseFinanceTransactionsOptions {
  /** 為 true 時於 onMounted 自動拉列表；嵌入於 Dialog 時設 false */
  fetchListOnMount?: boolean
}

export interface UseFinanceTransactionsReturn {
  list: Ref<TransactionItem[]>
  total: Ref<number>
  isLoading: Ref<boolean>
  queryParams: TransactionQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  handleDelete: (id: number) => Promise<void>
  createTransaction: (data: CreateTransactionData) => Promise<boolean>
  updateTransaction: (id: number, data: UpdateTransactionData) => Promise<boolean>
}

export function useFinanceTransactions(
  options?: UseFinanceTransactionsOptions,
): UseFinanceTransactionsReturn {
  const {
    list,
    total,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    handleDelete: baseDelete,
    isLoading,
  } = useBaseList<TransactionItem, TransactionQueryParams>(financeTransactionAPI, {
    page: 1,
    per_page: 20,
  })

  const createTransaction = async (data: CreateTransactionData): Promise<boolean> => {
    try {
      const response = await financeTransactionAPI.create(data)
      if (!response.result) {
        ElMessage.error(response.message || '交易新增失敗')
        return false
      }
      ElMessage.success('交易新增成功')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '交易新增失敗')
      return false
    }
  }

  const updateTransaction = async (id: number, data: UpdateTransactionData): Promise<boolean> => {
    try {
      const response = await financeTransactionAPI.update(id, data)
      if (!response.result) {
        ElMessage.error(response.message || '交易更新失敗')
        return false
      }
      ElMessage.success('交易更新成功')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '交易更新失敗')
      return false
    }
  }

  const handleDelete = (id: number) => {
    return baseDelete(id, '確定要刪除此筆交易記錄嗎？', (err) =>
      showComposableApiErrorToast(err, '刪除失敗'),
    )
  }

  if (options?.fetchListOnMount) {
    onMounted(() => fetchData())
  }

  return {
    list,
    total,
    isLoading,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    handleDelete,
    createTransaction,
    updateTransaction,
  }
}
