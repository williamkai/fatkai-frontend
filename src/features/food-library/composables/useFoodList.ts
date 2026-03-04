// src/composables/useFoodList.ts
import { useBaseList } from '@/composables/useBaseList'
import { onMounted } from 'vue'
import { foodItemAPI } from '../api'
import type { FoodItem, FoodQueryParams } from '../types'

export function useFoodList() {
  // 1. 使用通用列表邏輯
  const {
    list: foodList,
    total: totalItems,
    queryParams,
    fetchData: fetchFoods,
    handleSearch, // 這裡沒有 handleSortChange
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

  // 2. 初始化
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
    handleSortChange: handleSearch, // ★★★ 修正：這裡直接別名即可 ★★★
    changePage,
    handleDelete,
  }
}
