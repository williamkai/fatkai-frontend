import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeAccountAPI, financeTransactionAPI } from '../api'
import type {
  CreateTransactionData,
  TransactionItem,
  TransactionQueryParams,
  UpdateTransactionData,
} from '../types'

const ACCOUNT_ARCHIVED_ERROR_CODE = 'FINANCE_ACCOUNT_ARCHIVED'

/** 交易涉及的帳戶已封存（見 L-CS-04）：引導重新啟用相關帳戶，而非只顯示無法動作的錯誤。 */
async function promptReactivateArchivedAccounts(transaction: TransactionItem): Promise<void> {
  const candidates = [
    { id: transaction.account_id, name: transaction.account.name },
    ...(transaction.transfer_account_id != null && transaction.transfer_account
      ? [{ id: transaction.transfer_account_id, name: transaction.transfer_account.name }]
      : []),
  ]
  const names = candidates.map((c) => c.name).join('、')

  try {
    await ElMessageBox.confirm(
      `此操作涉及的帳戶（${names}）已封存或不存在。是否嘗試重新啟用相關帳戶後再重試？`,
      '帳戶已封存',
      { confirmButtonText: '重新啟用', cancelButtonText: '取消', type: 'warning' },
    )
  } catch (error: unknown) {
    if (error === 'cancel' || error === 'close') return
    showComposableApiErrorToast(error, '確認視窗發生非預期錯誤')
    return
  }

  const results = await Promise.allSettled(
    candidates.map((c) => financeAccountAPI.reactivate(c.id)),
  )
  const reactivatedCount = results.filter((r) => r.status === 'fulfilled' && r.value.result).length

  if (reactivatedCount > 0) {
    ElMessage.success(`已重新啟用 ${reactivatedCount} 個帳戶，請重新嘗試剛才的操作`)
  } else {
    ElMessage.error('找不到需要重新啟用的帳戶，請確認交易資訊')
  }
}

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
      if (error instanceof AppError && error.code === ACCOUNT_ARCHIVED_ERROR_CODE) {
        const transaction = list.value.find((t) => t.id === id)
        if (transaction) {
          await promptReactivateArchivedAccounts(transaction)
          return false
        }
      }
      showComposableApiErrorToast(error, '交易更新失敗')
      return false
    }
  }

  const handleDelete = (id: number) => {
    return baseDelete(id, '確定要刪除此筆交易記錄嗎？', (err) => {
      if (err instanceof AppError && err.code === ACCOUNT_ARCHIVED_ERROR_CODE) {
        const transaction = list.value.find((t) => t.id === id)
        if (transaction) {
          void promptReactivateArchivedAccounts(transaction)
          return
        }
      }
      showComposableApiErrorToast(err, '刪除失敗')
    })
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
