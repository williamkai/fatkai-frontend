import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { formatDateLocal } from '@/core/utils/date'
import { getInsightsVerdictMessage } from '../constants/insights-verdict'
import { analyticsAPI } from '../api'
import type { EnergyBalanceInsightsResponse } from '../types'
import { getYearStart } from '../utils/analyticsDateRange'
import { buildDietGapRanges } from '../utils/dietGapsFromDaily'
import type { DietGapRange } from '../utils/dietGapsFromDaily'

interface InsightsAnalyticsFilters {
  startDate: string
  endDate: string
}

interface AppliedInsightsQuery {
  startDate: string
  endDate: string
}

const MAX_ANALYTICS_CALENDAR_DAYS = 365

function getInclusiveCalendarDaySpan(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00`)
  const end = new Date(`${endDate}T00:00:00`)
  const msPerDay = 24 * 60 * 60 * 1000
  return Math.floor((end.getTime() - start.getTime()) / msPerDay) + 1
}

export interface UseAnalyticsInsightsReturn {
  filters: Ref<InsightsAnalyticsFilters>
  data: Ref<EnergyBalanceInsightsResponse | null>
  appliedQuery: Ref<AppliedInsightsQuery | null>
  isLoading: Ref<boolean>
  hasPendingFilterChange: Ref<boolean>
  hasData: Ref<boolean>
  hasFetched: Ref<boolean>
  dietGapRanges: Ref<DietGapRange[]>
  verdictMessage: Ref<string>
  canShowEnergyChart: Ref<boolean>
  canShowWeightChart: Ref<boolean>
  fetchData: () => Promise<void>
  updateFilters: (patch: Partial<InsightsAnalyticsFilters>) => void
  resetFilters: () => Promise<void>
}

export function useAnalyticsInsights(): UseAnalyticsInsightsReturn {
  const isLoading = ref(false)
  const hasFetched = ref(false)
  const data = ref<EnergyBalanceInsightsResponse | null>(null)

  const filters = ref<InsightsAnalyticsFilters>({
    startDate: getYearStart(),
    endDate: formatDateLocal(),
  })

  const appliedQuery = ref<AppliedInsightsQuery | null>(null)

  const hasPendingFilterChange = computed(() => {
    if (!appliedQuery.value) return false
    return (
      filters.value.startDate !== appliedQuery.value.startDate ||
      filters.value.endDate !== appliedQuery.value.endDate
    )
  })

  const hasData = computed(() => Boolean(data.value && data.value.daily.length > 0))

  const dietGapRanges = computed(() => buildDietGapRanges(data.value?.daily ?? []))

  const verdictMessage = computed(() => {
    if (!data.value) return ''
    return getInsightsVerdictMessage(data.value.verdict.code)
  })

  const canShowEnergyChart = computed(
    () => Boolean(data.value?.meta.can_compute_energy && data.value.energy?.adjusted),
  )

  const canShowWeightChart = computed(() => Boolean(data.value?.weight))

  const fetchData = async () => {
    const { startDate, endDate } = filters.value
    const spanDays = getInclusiveCalendarDaySpan(startDate, endDate)
    if (spanDays > MAX_ANALYTICS_CALENDAR_DAYS) {
      ElMessage.warning(`查詢區間不可超過 ${MAX_ANALYTICS_CALENDAR_DAYS} 個曆日，請縮小日期範圍`)
      return
    }

    isLoading.value = true
    try {
      const response = await analyticsAPI.getEnergyBalanceInsights({
        start_date: startDate,
        end_date: endDate,
      })
      if (response.result && response.data) {
        const payload = response.data
        data.value = {
          ...payload,
          goal_progress: payload.goal_progress
            ? {
                ...payload.goal_progress,
                projection_extension: payload.goal_progress.projection_extension ?? [],
              }
            : null,
        }
        appliedQuery.value = {
          startDate: payload.meta.query_start_date,
          endDate: payload.meta.query_end_date,
        }
      }
    } catch (error) {
      data.value = null
      appliedQuery.value = null
      showComposableApiErrorToast(error, '載入綜合分析資料失敗，請稍後再試')
    } finally {
      isLoading.value = false
      hasFetched.value = true
    }
  }

  const updateFilters = (patch: Partial<InsightsAnalyticsFilters>) => {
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
    appliedQuery,
    isLoading,
    hasPendingFilterChange,
    hasData,
    hasFetched,
    dietGapRanges,
    verdictMessage,
    canShowEnergyChart,
    canShowWeightChart,
    fetchData,
    updateFilters,
    resetFilters,
  }
}
