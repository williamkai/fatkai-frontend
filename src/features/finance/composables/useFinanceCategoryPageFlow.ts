import type { ComputedRef, Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import type { CategoryItem, CreateCategoryData, UpdateCategoryData } from '../types'
import { useFinanceCategories } from './useFinanceCategories'

export interface UseFinanceCategoryPageFlowReturn {
  allCategories: Ref<CategoryItem[]>
  incomeCategories: ComputedRef<CategoryItem[]>
  expenseCategories: ComputedRef<CategoryItem[]>
  isLoading: Ref<boolean>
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
    fetchCategories,
    createCategory,
    updateCategory,
    deleteCategory,
  } = useFinanceCategories({ fetchListOnMount: true })

  const showDialog = ref(false)
  const editingItem = ref<CategoryItem | null>(null)
  const activeTab = ref<'expense' | 'income'>('expense')
  const isSubmitting = ref(false)

  const openCreate = (): void => {
    editingItem.value = null
    showDialog.value = true
  }

  const openEdit = (item: CategoryItem): void => {
    editingItem.value = item
    showDialog.value = true
  }

  const handleSubmit = async (
    data: CreateCategoryData | UpdateCategoryData,
    id?: number,
  ): Promise<void> => {
    if (isSubmitting.value) return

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
        showDialog.value = false
        editingItem.value = null
      }
    } finally {
      isSubmitting.value = false
    }
  }

  const handleDelete = async (item: CategoryItem): Promise<void> => {
    const hasChildren = allCategories.value.some((c) => c.parent_id === item.id)
    const childWarning = hasChildren ? '（此分類含子分類，刪除後子分類將提升為頂層分類）' : ''
    try {
      await ElMessageBox.confirm(`確定要刪除分類「${item.name}」嗎？${childWarning}`, '刪除確認', {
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
    await deleteCategory(item.id)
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
