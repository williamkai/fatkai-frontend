import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeCategoryAPI } from '../api'
import type {
  CategoryItem,
  CategoryQueryParams,
  CategoryType,
  CreateCategoryData,
  UpdateCategoryData,
} from '../types'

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
  const {
    list: allCategories,
    isLoading,
    queryParams,
    fetchData,
  } = useBaseList<CategoryItem, CategoryQueryParams>(financeCategoryAPI, { page: 1, per_page: 100 })

  const incomeCategories = computed(() =>
    allCategories.value.filter((c) => c.category_type === 'income'),
  )
  const expenseCategories = computed(() =>
    allCategories.value.filter((c) => c.category_type === 'expense'),
  )

  const fetchCategories = async (type?: CategoryType): Promise<void> => {
    queryParams.category_type = type
    await fetchData()
  }

  const createCategory = async (data: CreateCategoryData): Promise<boolean> => {
    try {
      const response = await financeCategoryAPI.create(data)
      if (!response.result) {
        ElMessage.error(response.message || '分類新增失敗')
        return false
      }
      ElMessage.success('分類新增成功')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '分類新增失敗')
      return false
    }
  }

  const updateCategory = async (id: number, data: UpdateCategoryData): Promise<boolean> => {
    try {
      const response = await financeCategoryAPI.update(id, data)
      if (!response.result) {
        ElMessage.error(response.message || '分類更新失敗')
        return false
      }
      ElMessage.success('分類更新成功')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '分類更新失敗')
      return false
    }
  }

  const deleteCategory = async (id: number): Promise<boolean> => {
    try {
      const response = await financeCategoryAPI.delete(id)
      if (!response.result) {
        ElMessage.error(response.message || '分類刪除失敗')
        return false
      }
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
