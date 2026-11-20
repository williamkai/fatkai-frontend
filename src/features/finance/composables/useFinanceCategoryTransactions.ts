import type { Ref } from 'vue'
import type { CategoryTransactionFilter, TransactionItem, TransactionQueryParams } from '../types'
import { useFinanceTransactions } from './useFinanceTransactions'

export interface UseFinanceCategoryTransactionsReturn {
  list: Ref<TransactionItem[]>
  total: Ref<number>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  queryParams: TransactionQueryParams
  fetchData: () => Promise<void>
  changePage: (page: number) => void
}

/**
 * 報表「明細」抽屜用：唯讀列出某分類在區間內的收入或支出。
 * 沿用 useFinanceTransactions，因此線上（打 API）與 PWA 本機鏡像兩種模式的讀取邏輯一致；
 * 只看掛在該分類本身的交易（不含子分類），金額才對得上報表上的單列。
 */
export function useFinanceCategoryTransactions(
  filter: CategoryTransactionFilter,
): UseFinanceCategoryTransactionsReturn {
  const { list, total, isLoading, loadError, queryParams, fetchData, changePage } =
    useFinanceTransactions({ fetchListOnMount: false })

  queryParams.page = 1
  queryParams.per_page = 20
  queryParams.category_id = filter.categoryId
  queryParams.include_child_categories = false
  queryParams.transaction_type = filter.transactionType
  queryParams.start_date = filter.startDate
  queryParams.end_date = filter.endDate

  onMounted((): void => {
    void fetchData()
  })

  return { list, total, isLoading, loadError, queryParams, fetchData, changePage }
}
