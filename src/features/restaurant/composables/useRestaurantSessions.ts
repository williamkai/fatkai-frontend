import type { Ref } from 'vue'

import { useBaseList } from '@/composables/useBaseList'
import { restaurantSessionAPI } from '../api'
import { MEAL_SESSION_PAGE_SIZE } from '../constants/mealSession'
import type { CustomerMealSessionQueryParams, CustomerMealSessionRead } from '../types'

export interface UseRestaurantSessionsReturn {
  sessions: Ref<CustomerMealSessionRead[]>
  total: Ref<number>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  queryParams: CustomerMealSessionQueryParams
  fetchData: () => Promise<void>
  changePage: (page: number) => void
}

export function useRestaurantSessions(): UseRestaurantSessionsReturn {
  const {
    list: sessions,
    total,
    isLoading,
    loadError,
    queryParams,
    fetchData,
    changePage,
  } = useBaseList<CustomerMealSessionRead, CustomerMealSessionQueryParams>(restaurantSessionAPI, {
    page: 1,
    per_page: MEAL_SESSION_PAGE_SIZE,
  })

  onMounted(() => {
    void fetchData()
  })

  return { sessions, total, isLoading, loadError, queryParams, fetchData, changePage }
}
