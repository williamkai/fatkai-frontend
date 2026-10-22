import type { ComputedRef, Ref } from 'vue'

import { showComposableApiErrorToast, showUnexpectedErrorToast } from '@/core/ui/appErrorFeedback'
import type { CategoryItem, CreateCategoryData, UpdateCategoryData } from '../types'
import { useFinanceCategories } from './useFinanceCategories'

export interface UseFinanceCategoryPageFlowReturn {
  allCategories: Ref<CategoryItem[]>
  incomeCategories: ComputedRef<CategoryItem[]>
  expenseCategories: ComputedRef<CategoryItem[]>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  fetchCategories: () => Promise<void>
  showDialog: Ref<boolean>
  editingItem: Ref<CategoryItem | null>
  activeTab: Ref<'expense' | 'income'>
  isSubmitting: Ref<boolean>
  openCreate: () => void
  openEdit: (item: CategoryItem) => void
  handleSubmit: (data: CreateCategoryData | UpdateCategoryData, id?: number) => Promise<void>
  handleDelete: (item: CategoryItem) => Promise<void>
  topLevelExpense: ComputedRef<CategoryItem[]>
  topLevelIncome: ComputedRef<CategoryItem[]>
  totalCount: ComputedRef<number>
}

export function useFinanceCategoryPageFlow(): UseFinanceCategoryPageFlowReturn {
  const {
    allCategories,
    incomeCategories,
    expenseCategories,
    isLoading,
    loadError,
    fetchCategories,
    createCategory,
    updateCategory,
    deleteCategory,
  } = useFinanceCategories({ fetchListOnMount: true })

  const showDialog = ref(false)
  const editingItem = ref<CategoryItem | null>(null)
  const activeTab = ref<'expense' | 'income'>('expense')
  const isSubmitting = ref(false)

  // 每次開啟 editor 遞增；提交收尾只關閉「自己發起」的 editor，避免關掉使用者之後另開的表單（L-097）
  let dialogIntent = 0

  const openCreate = (): void => {
    dialogIntent++
    editingItem.value = null
    showDialog.value = true
  }

  const openEdit = (item: CategoryItem): void => {
    dialogIntent++
    editingItem.value = item
    showDialog.value = true
  }

  const handleSubmit = async (
    data: CreateCategoryData | UpdateCategoryData,
    id?: number,
  ): Promise<void> => {
    if (isSubmitting.value) return

    const submitIntent = dialogIntent
    isSubmitting.value = true
    try {
      let success = false
      if (id !== undefined) {
        success = await updateCategory(id, data as UpdateCategoryData)
      } else {
        success = await createCategory(data as CreateCategoryData)
      }
      if (success) {
        await fetchCategories()
        if (submitIntent === dialogIntent) {
          showDialog.value = false
          editingItem.value = null
        }
      }
    } catch (error) {
      showUnexpectedErrorToast(error, '分類儲存失敗')
    } finally {
      isSubmitting.value = false
    }
  }

  const handleDelete = async (item: CategoryItem): Promise<void> => {
    // 後端有子分類時一律拒絕刪除（finance_category_service.py::delete_category 的 has_delete_references），
    // 不會把子分類提升為頂層，所以直接擋下
    if (allCategories.value.some((c) => c.parent_id === item.id)) {
      ElMessage.warning(`「${item.name}」底下還有子分類，請先刪除子分類後再刪除`)
      return
    }
    try {
      await ElMessageBox.confirm(`確定要刪除分類「${item.name}」嗎？`, '刪除確認', {
        confirmButtonText: '確定刪除',
        cancelButtonText: '取消',
        type: 'warning',
        confirmButtonClass: 'el-button--danger',
      })
    } catch (error: unknown) {
      if (error === 'cancel' || error === 'close') return
      showComposableApiErrorToast(error, '刪除確認失敗')
      return
    }
    try {
      await deleteCategory(item.id)
    } catch (error) {
      showUnexpectedErrorToast(error, '分類刪除失敗')
    }
  }

  const topLevelExpense = computed(() =>
    expenseCategories.value.filter((c) => c.parent_id === null),
  )
  const topLevelIncome = computed(() => incomeCategories.value.filter((c) => c.parent_id === null))
  const totalCount = computed(() => allCategories.value.length)

  return {
    allCategories,
    incomeCategories,
    expenseCategories,
    isLoading,
    loadError,
    fetchCategories,
    showDialog,
    editingItem,
    activeTab,
    isSubmitting,
    openCreate,
    openEdit,
    handleSubmit,
    handleDelete,
    topLevelExpense,
    topLevelIncome,
    totalCount,
  }
}
