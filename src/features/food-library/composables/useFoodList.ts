import { foodItemAPI } from '../api'
import type { FoodItem, FoodQueryParams } from '../types'

export function useFoodList() {
  const {
    list: foodList,
    total: totalItems,
    queryParams,
    fetchData: fetchFoods,
    handleSearch,
    changePage,
    handleDelete,
    isLoading,
  } = useBaseList<FoodItem, FoodQueryParams>(foodItemAPI, {
    page: 1,
    per_page: 12,
    keyword: '',
    scope: 'smart',
    sort_by: 'updated_at',
    order: 'desc',
  })

  onMounted(() => {
    fetchFoods()
  })

  return {
    isLoading,
    foodList,
    totalItems,
    queryParams,
    fetchFoods,
    handleSearch,
    handleSortChange: handleSearch,
    changePage,
    handleDelete,
  }
}
