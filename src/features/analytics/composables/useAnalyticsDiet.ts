import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { formatDateLocal } from '@/core/utils/date'
import { analyticsAPI } from '../api'
import type {
  DietAnalyticsDailyRow,
  DietAnalyticsMonthBucket,
  DietAnalyticsResponse,
  DietChartMode,
} from '../types'

interface DietAnalyticsFilters {
  startDate: string
  endDate: string
}

interface SelectedMonth {
  year: number
  month: number
}

const MAX_ANALYTICS_CALENDAR_DAYS = 365

function getYearStart(): string {
  return `${new Date().getFullYear()}-01-01`
}

/** 曆日數（含首尾），與後端 DietLogAnalyticsParams 一致 */
function getInclusiveCalendarDaySpan(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00`)
  const end = new Date(`${endDate}T00:00:00`)
  const msPerDay = 24 * 60 * 60 * 1000
  return Math.floor((end.getTime() - start.getTime()) / msPerDay) + 1
}

export function useAnalyticsDiet() {
  const isLoading = ref(false)
  const data = ref<DietAnalyticsResponse | null>(null)
  const chartMode = ref<DietChartMode>('calories')
  const selectedMonth = ref<SelectedMonth | null>(null)

  const filters = ref<DietAnalyticsFilters>({
    startDate: getYearStart(),
    endDate: formatDateLocal(),
  })

  // 本年度查詢的年份（供月份條使用）
  const queryYear = computed(() => new Date(filters.value.startDate).getFullYear())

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

  const fetchData = async () => {
    const { startDate, endDate } = filters.value
    const spanDays = getInclusiveCalendarDaySpan(startDate, endDate)
    if (spanDays > MAX_ANALYTICS_CALENDAR_DAYS) {
      ElMessage.warning(`查詢區間不可超過 ${MAX_ANALYTICS_CALENDAR_DAYS} 個曆日，請縮小日期範圍`)
      return
    }

    isLoading.value = true
    selectedMonth.value = null
    try {
      const response = await analyticsAPI.getDietAnalytics({
        start_date: filters.value.startDate,
        end_date: filters.value.endDate,
      })
      if (response.result) {
        data.value = response.data
      }
    } catch (error) {
      data.value = null
      showComposableApiErrorToast(error, '載入飲食分析資料失敗，請稍後再試')
    } finally {
      isLoading.value = false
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

  onMounted(() => fetchData())

  return {
    filters,
    data,
    chartMode,
    selectedMonth,
    queryYear,
    isLoading,
    hasData,
    monthBucketMap,
    dailyForSelectedMonth,
    fetchData,
    updateFilters,
    resetFilters,
    selectMonth,
    clearMonth,
  }
}
