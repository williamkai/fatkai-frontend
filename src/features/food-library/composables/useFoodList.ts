import { AppError } from '@/core/errors'
import { foodItemAPI } from '../api'
import type { FoodItem, FoodQueryParams, CreateFoodData } from '../types'

export interface UseFoodListOptions {
  /**
   * 為 true 時於 onMounted 自動拉列表。
   * 嵌入頁（如飲食紀錄抽屜、表單）應維持預設 false，避免掛載即打 API。
   */
  fetchListOnMount?: boolean
}

export function useFoodList(options?: UseFoodListOptions) {
  const {
    list: foodList,
    total: totalItems,
    queryParams,
    fetchData: fetchFoods,
    handleSearch,
    changePage,
    handleDelete: baseDelete,
    isLoading,
  } = useBaseList<FoodItem, FoodQueryParams>(foodItemAPI, {
    page: 1,
    per_page: 12,
    keyword: '',
    scope: 'smart',
    sort_by: 'updated_at',
    order: 'desc',
  })

  const createFood = async (data: CreateFoodData) => {
    try {
      await foodItemAPI.create(data)
      ElMessage.success('新增成功！')
      return true
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error(error.message || '新增失敗')
      }
      return false
    }
  }

  const updateFood = async (id: number, data: Partial<CreateFoodData>) => {
    try {
      await foodItemAPI.update(id, data)
      ElMessage.success('更新成功！')
      return true
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error(error.message || '更新失敗')
      }
      return false
    }
  }

  const handleDelete = (id: number) => {
    baseDelete(id, '確定要刪除這個食物嗎？', (err: unknown) => {
      if (err instanceof AppError && !err.handled) {
        ElMessage.error('刪除失敗，請稍後再試')
      }
    })
  }

  if (options?.fetchListOnMount) {
    onMounted(() => {
      void fetchFoods()
    })
  }

  return {
    isLoading,
    foodList,
    totalItems,
    queryParams,
    fetchFoods,
    handleSearch,
    handleSortChange: handleSearch,
    changePage,
    createFood,
    updateFood,
    handleDelete,
  }
}
