import type { ComputedRef, Ref } from 'vue'
import type { ApiResponse, PaginatedData } from '@/core/types'
import { fetchPaginatedRange } from '@/core/utils/paginatedFetch'
import {
  formatDateLocal,
  todayTpeYmd,
  toTpeCalendarDateYmd,
  type YmdDateRange,
} from '@/core/utils/date'

import { traineeWorkoutLogAPI } from '../api'
import type { TraineeLogQueryParams, TraineeWorkoutSession } from '../types'

type LogViewMode = 'week' | 'month' | 'custom'

export interface TraineeLogDay {
  date: string
  logs: TraineeWorkoutSession[]
}

export interface UseTraineeWorkoutLogsReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  list: Ref<TraineeWorkoutSession[]>
  total: Ref<number>
  queryParams: TraineeLogQueryParams
  viewMode: Ref<LogViewMode>
  anchorDate: Ref<Date>
  dateRange: ComputedRef<YmdDateRange>
  logDays: ComputedRef<TraineeLogDay[]>
  isRangeIncomplete: ComputedRef<boolean>
  navigateDate: (direction: -1 | 1) => void
  handleDateRangeUpdate: (range: YmdDateRange) => void
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
}

/**
 * 教練讀取學員的全部 Workout Log（含綁定前，含標題與備註）。授權與範圍由後端依關係決定，
 * 關係已解除或教練資格被撤銷時後端拒絕，這裡不自行判斷。
 */
export function useTraineeWorkoutLogs(relationshipId: number): UseTraineeWorkoutLogsReturn {
  const todayAnchor = (): Date => {
    const [year, month, day] = todayTpeYmd().split('-').map(Number) as [number, number, number]
    return new Date(year, month - 1, day)
  }

  const viewMode = ref<LogViewMode>('week')
  const anchorDate = ref(todayAnchor())

  // 與健身紀錄一致：台北曆日、週一至週日、完整曆月。
  const calculateRange = (mode: 'week' | 'month', anchor: Date): YmdDateRange => {
    const year = anchor.getFullYear()
    const month = anchor.getMonth()
    if (mode === 'month') {
      return {
        start: formatDateLocal(new Date(year, month, 1)),
        end: formatDateLocal(new Date(year, month + 1, 0)),
      }
    }
    const weekday = anchor.getDay()
    const monday = anchor.getDate() + (weekday === 0 ? -6 : 1 - weekday)
    return {
      start: formatDateLocal(new Date(year, month, monday)),
      end: formatDateLocal(new Date(year, month, monday + 6)),
    }
  }

  const initialRange = calculateRange('week', anchorDate.value)
  let requestGeneration = 0
  const loadLogs = async (
    params: TraineeLogQueryParams,
  ): Promise<ApiResponse<PaginatedData<TraineeWorkoutSession>>> => {
    const generation = ++requestGeneration
    const snapshot = { ...params }
    if (viewMode.value === 'custom') return traineeWorkoutLogAPI.list(relationshipId, snapshot)

    // 月曆需要完整區間，沿用健身紀錄的分頁聚合工具與 500 筆上限。
    const result = await fetchPaginatedRange<TraineeWorkoutSession>({
      isStale: () => generation !== requestGeneration,
      fetchPage: async (
        page: number,
        perPage: number,
      ): Promise<PaginatedData<TraineeWorkoutSession>> => {
        const response = await traineeWorkoutLogAPI.list(relationshipId, {
          ...snapshot,
          page,
          per_page: perPage,
        })
        if (!response.result || !response.data)
          throw new Error(response.message || '載入訓練紀錄失敗')
        return response.data
      },
    })
    // result 為 null 只代表過期（換區間或元件卸載）；換區間的回應會被 useBaseList 丟棄，
    // 卸載時回 true 才不會讓 useBaseList 跳出無人要看的「載入失敗」
    return {
      result: true,
      data: {
        items: result?.items ?? [],
        total: result?.total ?? 0,
        page: 1,
        per_page: 500,
        total_pages: 1,
      },
    }
  }
  const { isLoading, loadError, list, total, queryParams, fetchData, handleSearch, changePage } =
    useBaseList<TraineeWorkoutSession, TraineeLogQueryParams>(
      { list: loadLogs },
      {
        page: 1,
        per_page: 10,
        keyword: '',
        start_date: initialRange.start,
        end_date: initialRange.end,
      },
    )

  const dateRange = computed<YmdDateRange>(() => ({
    start: queryParams.start_date ?? '',
    end: queryParams.end_date ?? '',
  }))

  const handleDateRangeUpdate = (range: YmdDateRange): void => {
    if (!range.start || !range.end) return
    queryParams.start_date = range.start
    queryParams.end_date = range.end
    handleSearch()
  }

  watch([viewMode, anchorDate], ([mode, anchor]) => {
    if (mode === 'custom') {
      handleSearch()
    } else {
      handleDateRangeUpdate(calculateRange(mode, anchor))
    }
  })

  const navigateDate = (direction: -1 | 1): void => {
    if (viewMode.value === 'custom') return
    const next = new Date(anchorDate.value)
    if (viewMode.value === 'week') {
      next.setDate(next.getDate() + direction * 7)
    } else {
      // 先移到月初，避免 1/31 往後切月時跳到 3 月。
      next.setDate(1)
      next.setMonth(next.getMonth() + direction)
    }
    anchorDate.value = next
  }

  const isRangeIncomplete = computed<boolean>(
    () => viewMode.value !== 'custom' && total.value > list.value.length,
  )

  // 週／月分組完整區間；自訂分組當頁資料。
  const logDays = computed<TraineeLogDay[]>(() => {
    const days = new Map<string, TraineeWorkoutSession[]>()
    for (const log of list.value) {
      const date = toTpeCalendarDateYmd(log.start_time)
      const logs = days.get(date) ?? []
      logs.push(log)
      days.set(date, logs)
    }
    return [...days.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, logs]) => ({ date, logs }))
  })

  onMounted(() => void fetchData())
  onUnmounted(() => {
    requestGeneration += 1
  })

  return {
    isLoading,
    loadError,
    list,
    total,
    queryParams,
    viewMode,
    anchorDate,
    dateRange,
    logDays,
    isRangeIncomplete,
    navigateDate,
    handleDateRangeUpdate,
    fetchData,
    handleSearch,
    changePage,
  }
}
