import { offlineDb } from '@/core/offline/db'
import { readProfileSnapshot } from '@/core/offline/profileSnapshotCache'
import { useModuleSyncMode } from '@/core/offline/useModuleSyncMode'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { SystemModuleCode } from '@/core/types'
import { formatDateLocal } from '@/core/utils/date'
import { computeEnergyBalanceInsights } from '../offline/insightsCompute'
import type { InsightsProfileSnapshot } from '../offline/insightsCompute'
import { useAuthStore } from '@/stores/auth'
import { getInsightsVerdictMessage } from '../constants/insightsVerdict'
import { analyticsAPI } from '../api'
import type { EnergyBalanceInsightsResponse } from '../types'
import { getYearStart, warnIfAnalyticsRangeTooLong } from '../utils/analyticsDateRange'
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

export interface UseAnalyticsInsightsReturn {
  filters: Ref<InsightsAnalyticsFilters>
  data: Ref<EnergyBalanceInsightsResponse | null>
  appliedQuery: Ref<AppliedInsightsQuery | null>
  isLoading: Ref<boolean>
  hasPendingFilterChange: ComputedRef<boolean>
  hasData: ComputedRef<boolean>
  hasFetched: Ref<boolean>
  dietGapRanges: ComputedRef<DietGapRange[]>
  verdictMessage: ComputedRef<string>
  canShowEnergyChart: ComputedRef<boolean>
  canShowWeightChart: ComputedRef<boolean>
  fetchData: () => Promise<void>
  updateFilters: (patch: Partial<InsightsAnalyticsFilters>) => void
  resetFilters: () => Promise<void>
}

export function useAnalyticsInsights(): UseAnalyticsInsightsReturn {
  // 這個計算同時需要 DIET_LOG／BODY_METRIC 兩份 mirror，對齊後端 require_module(DIET_LOG,
  // BODY_METRIC) 雙模組權限閘門：只有兩者都能讀本地時才走本地計算，否則走 API。
  const bodyMetricSyncMode = useModuleSyncMode(SystemModuleCode.BODY_METRIC)
  const dietLogSyncMode = useModuleSyncMode(SystemModuleCode.DIET_LOG)
  const authStore = useAuthStore()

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

  const canShowEnergyChart = computed(() =>
    Boolean(data.value?.meta.can_compute_energy && data.value.energy?.adjusted),
  )

  const canShowWeightChart = computed(() => Boolean(data.value?.weight))

  const guard = useAsyncGuard()

  const applyPayload = (payload: EnergyBalanceInsightsResponse): void => {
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

  const fetchData = async () => {
    const { startDate, endDate } = filters.value
    if (!warnIfAnalyticsRangeTooLong(startDate, endDate)) {
      return
    }

    isLoading.value = true
    // 是否仍是最新一次 fetchData() 呼叫，見 useAnalyticsDiet.ts 的同款註解
    let current = true
    try {
      if (
        bodyMetricSyncMode.shouldReadLocalMirror.value &&
        dietLogSyncMode.shouldReadLocalMirror.value
      ) {
        const localResult = await guard.run(async () => {
          const [bodyMetricRecords, dietLogRecords] = await Promise.all([
            offlineDb.bodyMetricMirror.toArray(),
            offlineDb.dietLogMirror.toArray(),
          ])
          const userUuid = authStore.user?.user_uuid
          const snapshot = userUuid ? await readProfileSnapshot(userUuid) : null
          return { bodyMetricRecords, dietLogRecords, snapshot }
        })
        current = localResult.ok
        if (!localResult.ok) return
        const profile: InsightsProfileSnapshot | null = localResult.value.snapshot
          ? {
              goalType: localResult.value.snapshot.goalType as InsightsProfileSnapshot['goalType'],
              targetWeightKg: localResult.value.snapshot.targetWeightKg,
            }
          : null
        const payload = computeEnergyBalanceInsights(
          localResult.value.bodyMetricRecords,
          localResult.value.dietLogRecords,
          profile,
          startDate,
          endDate,
        )
        applyPayload(payload)
        return
      }

      const apiResult = await guard.run(() =>
        analyticsAPI.getEnergyBalanceInsights({ start_date: startDate, end_date: endDate }),
      )
      current = apiResult.ok
      if (!apiResult.ok) return
      const response = apiResult.value
      if (response.result && response.data) {
        applyPayload(response.data)
      }
    } catch (error) {
      data.value = null
      appliedQuery.value = null
      showComposableApiErrorToast(error, '載入綜合分析資料失敗，請稍後再試')
    } finally {
      if (current) {
        isLoading.value = false
        hasFetched.value = true
      }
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
