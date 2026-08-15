import type { ComputedRef, Ref } from 'vue'
import { offlineDb } from '@/core/offline/db'
import { useModuleSyncMode } from '@/core/offline/useModuleSyncMode'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { SystemModuleCode } from '@/core/types'
import { formatDateLocal } from '@/core/utils/date'
import { computeDietAnalytics } from '@/features/diet-log/offline/analyticsCompute'
import { analyticsAPI } from '../api'
import type {
  DietAnalyticsDailyRow,
  DietAnalyticsMonthBucket,
  DietAnalyticsResponse,
  DietChartMode,
} from '../types'
import { getYearStart, warnIfAnalyticsRangeTooLong } from '../utils/analyticsDateRange'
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
  const { shouldReadLocalMirror } = useModuleSyncMode(SystemModuleCode.DIET_LOG)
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

  const guard = useAsyncGuard()

  const fetchData = async () => {
    const { startDate, endDate } = filters.value
    if (!warnIfAnalyticsRangeTooLong(startDate, endDate)) {
      return
    }

    isLoading.value = true
    selectedMonth.value = null
    // 是否仍是最新一次 fetchData() 呼叫；只有在還沒被更新一次呼叫超過（result.ok）時才是 true，
    // run() 重新拋出例外也代表仍是最新一次（過期的例外已被 run() 吞掉），finally 據此決定要不要
    // 收尾 loading／hasFetched，避免較舊那次呼叫蓋掉較新那次還在進行中的 loading 狀態。
    let current = true
    try {
      if (shouldReadLocalMirror.value) {
        const localResult = await guard.run(() => offlineDb.dietLogMirror.toArray())
        current = localResult.ok
        if (!localResult.ok) return
        const result = computeDietAnalytics(localResult.value, startDate, endDate)
        data.value = result
        appliedQuery.value = { startDate: result.meta.start_date, endDate: result.meta.end_date }
        clearInvalidSelectedMonth()
        return
      }

      const apiResult = await guard.run(() =>
        analyticsAPI.getDietAnalytics({
          start_date: filters.value.startDate,
          end_date: filters.value.endDate,
        }),
      )
      current = apiResult.ok
      if (!apiResult.ok) return
      const response = apiResult.value
      if (response.result) {
        data.value = response.data
        appliedQuery.value = {
          startDate: response.data.meta.start_date,
          endDate: response.data.meta.end_date,
        }
        clearInvalidSelectedMonth()
      }
    } catch (error) {
      data.value = null
      appliedQuery.value = null
      showComposableApiErrorToast(error, '載入飲食分析資料失敗，請稍後再試')
    } finally {
      if (current) {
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
