import type { ComputedRef, Ref } from 'vue'

import type {
  BudgetItem,
  BudgetSummaryRead,
  CategoryItem,
  CreateBudgetData,
  UpdateBudgetData,
} from '../types'
import { showUnexpectedErrorToast } from '@/core/ui/appErrorFeedback'
import { useFinanceBudgets } from './useFinanceBudgets'
import { useFinanceCategories } from './useFinanceCategories'

export interface UseFinanceBudgetPageFlowReturn {
  list: Ref<BudgetItem[]>
  expenseCategories: ComputedRef<CategoryItem[]>
  showDialog: Ref<boolean>
  editingItem: Ref<BudgetItem | null>
  isSubmitting: Ref<boolean>
  openCreate: () => void
  openEdit: (budgetId: number) => void
  handleSubmit: (data: CreateBudgetData | UpdateBudgetData, id?: number) => Promise<void>
  handleValidationError: (message: string) => void
  handleDelete: (id: number) => Promise<void>
  activeSummaries: ComputedRef<BudgetSummaryRead[]>
  inactiveBudgets: ComputedRef<BudgetItem[]>
  totalBudgetLoading: ComputedRef<boolean>
  loadError: Ref<boolean>
  fetchData: () => Promise<void>
}

export function useFinanceBudgetPageFlow(): UseFinanceBudgetPageFlowReturn {
  const {
    list,
    summaries,
    isLoading,
    loadError,
    fetchData,
    isSummaryLoading,
    createBudget,
    updateBudget,
    handleDelete,
  } = useFinanceBudgets({ fetchListOnMount: true })
  const { expenseCategories } = useFinanceCategories({ fetchListOnMount: true })

  const showDialog = ref(false)
  const editingItem = ref<BudgetItem | null>(null)
  const isSubmitting = ref(false)

  const openCreate = (): void => {
    editingItem.value = null
    showDialog.value = true
  }

  const openEdit = (budgetId: number): void => {
    const found = list.value.find((b) => b.id === budgetId)
    if (found) {
      editingItem.value = found
      showDialog.value = true
    }
  }

  const handleSubmit = async (
    data: CreateBudgetData | UpdateBudgetData,
    id?: number,
  ): Promise<void> => {
    if (isSubmitting.value) return

    isSubmitting.value = true
    try {
      let success = false
      if (id !== undefined) {
        success = await updateBudget(id, data as UpdateBudgetData)
      } else {
        success = await createBudget(data as CreateBudgetData)
      }
      // create／update 已內建 fetchData，此處只關 dialog
      if (success) {
        showDialog.value = false
        editingItem.value = null
      }
    } catch (error) {
      showUnexpectedErrorToast(error, '預算儲存失敗')
    } finally {
      isSubmitting.value = false
    }
  }

  const handleValidationError = (message: string): void => {
    ElMessage.warning(message)
  }

  const activeSummaries = computed(() => summaries.value)
  const inactiveBudgets = computed(() => list.value.filter((b) => !b.is_active))
  const totalBudgetLoading = computed(() => isLoading.value || isSummaryLoading.value)

  return {
    list,
    expenseCategories,
    showDialog,
    editingItem,
    isSubmitting,
    openCreate,
    openEdit,
    handleSubmit,
    handleValidationError,
    handleDelete,
    activeSummaries,
    inactiveBudgets,
    totalBudgetLoading,
    loadError,
    fetchData,
  }
}
