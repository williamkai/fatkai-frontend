import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeBudgetAPI } from '../api'
import type {
  BudgetItem,
  BudgetQueryParams,
  BudgetSummaryRead,
  CreateBudgetData,
  UpdateBudgetData,
} from '../types'

export interface UseFinanceBudgetsOptions {
  fetchListOnMount?: boolean
}

export interface UseFinanceBudgetsReturn {
  list: Ref<BudgetItem[]>
  summaries: Ref<BudgetSummaryRead[]>
  isLoading: Ref<boolean>
  isSummaryLoading: Ref<boolean>
  fetchData: () => Promise<void>
  fetchSummaries: () => Promise<void>
  createBudget: (data: CreateBudgetData) => Promise<boolean>
  updateBudget: (id: number, data: UpdateBudgetData) => Promise<boolean>
  handleDelete: (id: number) => Promise<void>
}

export function useFinanceBudgets(options?: UseFinanceBudgetsOptions): UseFinanceBudgetsReturn {
  const {
    list,
    isLoading,
    fetchData,
    handleDelete: baseDelete,
  } = useBaseList<BudgetItem, BudgetQueryParams>(financeBudgetAPI, { page: 1, per_page: 100 })

  const summaries = ref<BudgetSummaryRead[]>([])
  const isSummaryLoading = ref(false)
  let summaryVersion = 0

  const fetchSummaries = async () => {
    const currentVersion = ++summaryVersion
    isSummaryLoading.value = true
    try {
      const res = await financeBudgetAPI.listActiveSummaries()
      if (currentVersion !== summaryVersion) return
      if (res.result) summaries.value = res.data
    } catch (error: unknown) {
      if (currentVersion !== summaryVersion) return
      showComposableApiErrorToast(error, '預算摘要載入失敗')
    } finally {
      if (currentVersion === summaryVersion) {
        isSummaryLoading.value = false
      }
    }
  }

  const createBudget = async (data: CreateBudgetData): Promise<boolean> => {
    try {
      const response = await financeBudgetAPI.create(data)
      if (!response.result) {
        ElMessage.error(response.message || '預算新增失敗')
        return false
      }
      ElMessage.success('預算新增成功')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '預算新增失敗')
      return false
    }
  }

  const updateBudget = async (id: number, data: UpdateBudgetData): Promise<boolean> => {
    try {
      const response = await financeBudgetAPI.update(id, data)
      if (!response.result) {
        ElMessage.error(response.message || '預算更新失敗')
        return false
      }
      ElMessage.success('預算更新成功')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '預算更新失敗')
      return false
    }
  }

  const handleDelete = async (id: number): Promise<void> => {
    await baseDelete(id, '確定要刪除此預算嗎？', (err) =>
      showComposableApiErrorToast(err, '刪除失敗'),
    )
  }

  if (options?.fetchListOnMount === true) {
    onMounted(async () => {
      await fetchData()
      // fetchSummaries 由 watch(list) 統一觸發，避免掛載時呼叫兩次
    })

    watch(list, async () => {
      await fetchSummaries()
    })
  }

  return {
    list,
    summaries,
    isLoading,
    isSummaryLoading,
    fetchData,
    fetchSummaries,
    createBudget,
    updateBudget,
    handleDelete,
  }
}
