import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeCategoryAPI } from '../api'
import type { CategoryItem, CategoryType, CreateCategoryData, UpdateCategoryData } from '../types'

export interface UseFinanceCategoriesReturn {
  allCategories: Ref<CategoryItem[]>
  incomeCategories: ComputedRef<CategoryItem[]>
  expenseCategories: ComputedRef<CategoryItem[]>
  isLoading: Ref<boolean>
  fetchCategories: (type?: CategoryType) => Promise<void>
  createCategory: (data: CreateCategoryData) => Promise<boolean>
  updateCategory: (id: number, data: UpdateCategoryData) => Promise<boolean>
  deleteCategory: (id: number) => Promise<boolean>
}

export function useFinanceCategories(): UseFinanceCategoriesReturn {
  const allCategories = ref<CategoryItem[]>([])
  const isLoading = ref(false)

  const incomeCategories = computed(() =>
    allCategories.value.filter((c) => c.category_type === 'income'),
  )
  const expenseCategories = computed(() =>
    allCategories.value.filter((c) => c.category_type === 'expense'),
  )

  const fetchCategories = async (type?: CategoryType) => {
    isLoading.value = true
    try {
      const res = await financeCategoryAPI.list(type ? { category_type: type } : undefined)
      if (res.result) allCategories.value = res.data.items
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '分類載入失敗')
    } finally {
      isLoading.value = false
    }
  }

  const createCategory = async (data: CreateCategoryData): Promise<boolean> => {
    try {
      await financeCategoryAPI.create(data)
      ElMessage.success('分類新增成功')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '分類新增失敗')
      return false
    }
  }

  const updateCategory = async (id: number, data: UpdateCategoryData): Promise<boolean> => {
    try {
      await financeCategoryAPI.update(id, data)
      ElMessage.success('分類更新成功')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '分類更新失敗')
      return false
    }
  }

  const deleteCategory = async (id: number): Promise<boolean> => {
    try {
      await financeCategoryAPI.delete(id)
      ElMessage.success('分類刪除成功')
      await fetchCategories()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '分類刪除失敗')
      return false
    }
  }

  onMounted(() => fetchCategories())

  return {
    allCategories,
    incomeCategories,
    expenseCategories,
    isLoading,
    fetchCategories,
    createCategory,
    updateCategory,
    deleteCategory,
  }
}
