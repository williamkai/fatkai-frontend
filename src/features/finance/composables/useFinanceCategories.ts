import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeCategoryAPI } from '../api'
import type {
  CategoryItem,
  CategoryQueryParams,
  CreateCategoryData,
  UpdateCategoryData,
} from '../types'

export interface UseFinanceCategoriesOptions {
  /** 為 true 時於 onMounted 自動拉列表；嵌入頁（僅需既有分類做顯示）應維持預設 false 避免掛載即打 API */
  fetchListOnMount?: boolean
}

export interface UseFinanceCategoriesReturn {
  allCategories: Ref<CategoryItem[]>
  incomeCategories: ComputedRef<CategoryItem[]>
  expenseCategories: ComputedRef<CategoryItem[]>
  isLoading: Ref<boolean>
  fetchCategories: () => Promise<void>
  createCategory: (data: CreateCategoryData) => Promise<boolean>
  updateCategory: (id: number, data: UpdateCategoryData) => Promise<boolean>
  deleteCategory: (id: number) => Promise<boolean>
}

export function useFinanceCategories(
  options?: UseFinanceCategoriesOptions,
): UseFinanceCategoriesReturn {
  const {
    list: allCategories,
    isLoading,
    fetchData,
  } = useBaseList<CategoryItem, CategoryQueryParams>(financeCategoryAPI, { page: 1, per_page: 100 })

  const incomeCategories = computed(() =>
    allCategories.value.filter((c) => c.category_type === 'income'),
  )
  const expenseCategories = computed(() =>
    allCategories.value.filter((c) => c.category_type === 'expense'),
  )

  // 分類全撈後於前端依 category_type 篩選（見上方 computed）；fetchData 本身不接受 type 篩選參數，
  // 避免呼叫端漏帶參數時，靜默清掉 queryParams 上既有的篩選狀態
  const fetchCategories = async (): Promise<void> => {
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

  if (options?.fetchListOnMount) {
    onMounted(() => {
      void fetchCategories()
    })
  }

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
