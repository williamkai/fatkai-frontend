import type { Ref } from 'vue'

import { workoutLogAPI } from '../api'
import type { WorkoutLogItem, WorkoutLogQueryParams } from '../types'

export interface UseWorkoutHistorySelectorReturn {
  isLoading: Ref<boolean>
  historyLogs: Ref<WorkoutLogItem[]>
  totalItems: Ref<number>
  queryParams: WorkoutLogQueryParams
  fetchHistory: () => Promise<void>
  changePage: (page: number) => void
}

export function useWorkoutHistorySelector(
  isVisible: Ref<boolean>,
): UseWorkoutHistorySelectorReturn {
  const {
    isLoading,
    list: historyLogs,
    total: totalItems,
    queryParams,
    fetchData: fetchHistory,
    changePage,
  } = useBaseList<WorkoutLogItem, WorkoutLogQueryParams>(workoutLogAPI, {
    page: 1,
    per_page: 10,
    keyword: '',
  })

  let ignoreNextKeywordChange = false

  const { schedule, cancel } = useDebouncedCallback(() => {
    queryParams.page = 1
    void fetchHistory()
  })

  watch(isVisible, (visible) => {
    cancel()
    if (!visible) return
    if (queryParams.keyword !== '') {
      ignoreNextKeywordChange = true
    }
    queryParams.keyword = ''
    queryParams.page = 1
    void fetchHistory()
  })

  watch(
    () => queryParams.keyword,
    () => {
      if (ignoreNextKeywordChange) {
        ignoreNextKeywordChange = false
        return
      }
      if (!isVisible.value) return
      schedule()
    },
  )

  return {
    isLoading,
    historyLogs,
    totalItems,
    queryParams,
    fetchHistory,
    changePage,
  }
}
