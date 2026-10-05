import type { Ref } from 'vue'

import { traineeWorkoutLogAPI } from '../api'
import type { TraineeLogQueryParams, TraineeWorkoutSession } from '../types'

export interface UseTraineeWorkoutLogsReturn {
  isLoading: Ref<boolean>
  list: Ref<TraineeWorkoutSession[]>
  total: Ref<number>
  queryParams: TraineeLogQueryParams
  dateRange: Ref<string[] | null>
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
}

/**
 * 教練讀取學員的全部 Workout Log（含綁定前，含標題與備註）。授權與範圍由後端依關係決定，
 * 關係已解除或教練資格被撤銷時後端拒絕，這裡不自行判斷。
 */
export function useTraineeWorkoutLogs(relationshipId: number): UseTraineeWorkoutLogsReturn {
  const { isLoading, list, total, queryParams, fetchData, handleSearch, changePage } = useBaseList<
    TraineeWorkoutSession,
    TraineeLogQueryParams
  >(
    { list: (params) => traineeWorkoutLogAPI.list(relationshipId, params) },
    { page: 1, per_page: 10, keyword: '' },
  )

  const dateRange = computed<string[] | null>({
    get: () =>
      queryParams.start_date && queryParams.end_date
        ? [queryParams.start_date, queryParams.end_date]
        : null,
    set: (range: string[] | null) => {
      queryParams.start_date = range?.[0]
      queryParams.end_date = range?.[1]
      handleSearch()
    },
  })

  onMounted(() => void fetchData())

  return { isLoading, list, total, queryParams, dateRange, fetchData, handleSearch, changePage }
}
