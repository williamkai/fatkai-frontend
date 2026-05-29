import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { financeBudgetAPI } from '../api'
import type { BudgetItem, BudgetSummaryRead, CreateBudgetData, UpdateBudgetData } from '../types'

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
  const list = ref<BudgetItem[]>([])
  const summaries = ref<BudgetSummaryRead[]>([])
  const isLoading = ref(false)
  const isSummaryLoading = ref(false)
  let summaryVersion = 0

  const fetchData = async () => {
    isLoading.value = true
    try {
      const res = await financeBudgetAPI.list()
      if (res.result) list.value = res.data.items
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '預算載入失敗')
    } finally {
      isLoading.value = false
    }
  }

  const fetchSummaries = async () => {
    if (list.value.length === 0) return
    const currentVersion = ++summaryVersion
    isSummaryLoading.value = true
    try {
      const results = await Promise.all(
        list.value.map((b) => financeBudgetAPI.getSummary(b.id)),
      )
      if (currentVersion !== summaryVersion) return
      summaries.value = results
        .filter((r) => r.result)
        .map((r) => r.data)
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
      await financeBudgetAPI.create(data)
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
      await financeBudgetAPI.update(id, data)
      ElMessage.success('預算更新成功')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '預算更新失敗')
      return false
    }
  }

  const handleDelete = async (id: number) => {
    await confirmAndDelete(
      async () => {
        await financeBudgetAPI.delete(id)
      },
      {
        message: '確定要刪除此預算嗎？',
        title: '刪除預算',
        successMessage: '預算已刪除',
        afterSuccess: () => fetchData(),
        onError: (err) => showComposableApiErrorToast(err, '刪除失敗'),
      },
    )
  }

  if (options?.fetchListOnMount !== false) {
    onMounted(async () => {
      await fetchData()
      // fetchSummaries 由 watch(list) 統一觸發，避免掛載時呼叫兩次
    })

    watch(list, async (newList) => {
      if (newList.length > 0) await fetchSummaries()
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
