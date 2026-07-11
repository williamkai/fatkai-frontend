import type { ComputedRef, Ref } from 'vue'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { formatDateLocal } from '@/core/utils/date'
import { analyticsAPI } from '../api'
import type {
  DietAnalyticsDailyRow,
  DietAnalyticsMonthBucket,
  DietAnalyticsResponse,
  DietChartMode,
} from '../types'
import {
  getInclusiveCalendarDaySpan,
  getYearStart,
  MAX_ANALYTICS_CALENDAR_DAYS,
} from '../utils/analyticsDateRange'
import type { MonthInRange } from '../utils/dietAnalyticsRange'
import {
  getMonthsInDateRange,
  isMonthInRangeList,
  spansMultipleYears,
} from '../utils/dietAnalyticsRange'

interface DietAnalyticsFilters {
  startDate: string
  endDate: string
}

interface SelectedMonth {
  year: number
  month: number
}

interface AppliedDietQuery {
  startDate: string
  endDate: string
}

export interface UseAnalyticsDietReturn {
  filters: Ref<DietAnalyticsFilters>
  data: Ref<DietAnalyticsResponse | null>
  chartMode: Ref<DietChartMode>
  selectedMonth: Ref<SelectedMonth | null>
  appliedQuery: Ref<AppliedDietQuery | null>
  monthsInRange: ComputedRef<MonthInRange[]>
  querySpansMultipleYears: ComputedRef<boolean>
  hasPendingFilterChange: ComputedRef<boolean>
  isLoading: Ref<boolean>
  hasData: ComputedRef<boolean>
  hasFetched: Ref<boolean>
  monthBucketMap: ComputedRef<Map<string, DietAnalyticsMonthBucket>>
  dailyForSelectedMonth: ComputedRef<DietAnalyticsDailyRow[]>
  fetchData: () => Promise<void>
  updateFilters: (patch: Partial<DietAnalyticsFilters>) => void
  resetFilters: () => Promise<void>
  selectMonth: (year: number, month: number) => void
  clearMonth: () => void
}

export function useAnalyticsDiet(): UseAnalyticsDietReturn {
  const isLoading = ref(false)
  const hasFetched = ref(false)
  const data = ref<DietAnalyticsResponse | null>(null)
  const chartMode = ref<DietChartMode>('calories')
  const selectedMonth = ref<SelectedMonth | null>(null)

  const filters = ref<DietAnalyticsFilters>({
    startDate: getYearStart(),
    endDate: formatDateLocal(),
  })

  /** 僅在 fetchData 成功後更新，與 API 回傳區間一致 */
  const appliedQuery = ref<AppliedDietQuery | null>(null)

  const monthsInRange = computed(() => {
    if (!appliedQuery.value) return []
    return getMonthsInDateRange(appliedQuery.value.startDate, appliedQuery.value.endDate)
  })

  const querySpansMultipleYears = computed(() => {
    if (!appliedQuery.value) return false
    return spansMultipleYears(appliedQuery.value.startDate, appliedQuery.value.endDate)
  })

  const hasPendingFilterChange = computed(() => {
    if (!appliedQuery.value) return false
    return (
      filters.value.startDate !== appliedQuery.value.startDate ||
      filters.value.endDate !== appliedQuery.value.endDate
    )
  })

  const hasData = computed(() => Boolean(data.value && data.value.daily.length > 0))

  // key = "year-month"，方便 MonthStrip 快速查
  const monthBucketMap = computed(() => {
    const map = new Map<string, DietAnalyticsMonthBucket>()
    for (const b of data.value?.by_month ?? []) {
      map.set(`${b.year}-${b.month}`, b)
    }
    return map
  })

  // 依選月過濾每日資料（null = 全部）
  const dailyForSelectedMonth = computed<DietAnalyticsDailyRow[]>(() => {
    const daily = data.value?.daily ?? []
    if (!selectedMonth.value) return daily
    const { year, month } = selectedMonth.value
    return daily.filter((d) => {
      const [y, m] = d.target_date.split('-').map(Number)
      return y === year && m === month
    })
  })

  const selectMonth = (year: number, month: number) => {
    if (selectedMonth.value?.year === year && selectedMonth.value?.month === month) {
      selectedMonth.value = null
    } else {
      selectedMonth.value = { year, month }
    }
  }

  const clearMonth = () => {
    selectedMonth.value = null
  }

  let fetchGen = 0

  const fetchData = async () => {
    const { startDate, endDate } = filters.value
    const spanDays = getInclusiveCalendarDaySpan(startDate, endDate)
    if (spanDays > MAX_ANALYTICS_CALENDAR_DAYS) {
      ElMessage.warning(`查詢區間不可超過 ${MAX_ANALYTICS_CALENDAR_DAYS} 個曆日，請縮小日期範圍`)
      return
    }

    const gen = ++fetchGen
    isLoading.value = true
    selectedMonth.value = null
    try {
      const response = await analyticsAPI.getDietAnalytics({
        start_date: filters.value.startDate,
        end_date: filters.value.endDate,
      })
      if (gen !== fetchGen) return
      if (response.result) {
        data.value = response.data
        appliedQuery.value = {
          startDate: response.data.meta.start_date,
          endDate: response.data.meta.end_date,
        }
        clearInvalidSelectedMonth()
      }
    } catch (error) {
      if (gen !== fetchGen) return
      data.value = null
      appliedQuery.value = null
      showComposableApiErrorToast(error, '載入飲食分析資料失敗，請稍後再試')
    } finally {
      if (gen === fetchGen) {
        isLoading.value = false
        hasFetched.value = true
      }
    }
  }

  const clearInvalidSelectedMonth = () => {
    if (!selectedMonth.value) return
    const { year, month } = selectedMonth.value
    if (!isMonthInRangeList(monthsInRange.value, year, month)) {
      selectedMonth.value = null
    }
  }

  const updateFilters = (patch: Partial<DietAnalyticsFilters>) => {
    filters.value = { ...filters.value, ...patch }
  }

  const resetFilters = async () => {
    filters.value = {
      startDate: getYearStart(),
      endDate: formatDateLocal(),
    }
    await fetchData()
  }

  return {
    filters,
    data,
    chartMode,
    selectedMonth,
    appliedQuery,
    monthsInRange,
    querySpansMultipleYears,
    hasPendingFilterChange,
    isLoading,
    hasData,
    hasFetched,
    monthBucketMap,
    dailyForSelectedMonth,
    fetchData,
    updateFilters,
    resetFilters,
    selectMonth,
    clearMonth,
  }
}
