import { offlineDb } from '@/offline/storage/db'
import { readProfileSnapshot } from '@/offline/storage/profileSnapshotCache'
import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import { showUnexpectedErrorToast } from '@/core/ui/appErrorFeedback'
import { SystemModuleCode } from '@/core/types'
import { addDaysToYmd, formatDateLocal } from '@/core/utils/date'
import { useAuthStore } from '@/stores/auth'
import { analyticsAPI } from '../api'
import { computeWeightTrend, type WeightTrendProfileSnapshot } from '../offline/weightTrendCompute'
import type { WeightTrendResponse } from '../types'
import { warnIfAnalyticsRangeTooLong } from '../utils/analyticsDateRange'

/** 預設查看最近 90 天（含今日） */
export const WEIGHT_TREND_DEFAULT_DAYS = 90

interface WeightTrendFilters {
  startDate: string
  endDate: string
}

export interface UseAnalyticsWeightTrendReturn {
  filters: Ref<WeightTrendFilters>
  data: Ref<WeightTrendResponse | null>
  isLoading: Ref<boolean>
  hasFetched: Ref<boolean>
  hasPendingFilterChange: ComputedRef<boolean>
  hasData: ComputedRef<boolean>
  fetchData: () => Promise<void>
  updateFilters: (patch: Partial<WeightTrendFilters>) => void
  applyPresetDays: (days: number) => Promise<void>
  resetFilters: () => Promise<void>
}

function buildDefaultFilters(days = WEIGHT_TREND_DEFAULT_DAYS): WeightTrendFilters {
  const endDate = formatDateLocal()
  return { startDate: addDaysToYmd(endDate, -(days - 1)), endDate }
}

export function useAnalyticsWeightTrend(): UseAnalyticsWeightTrendReturn {
  // 只依賴體態一個模組：本機優先裝置由體態鏡像直接算（對照後端 GetWeightTrendUseCase），否則走 API
  const bodyMetricSyncMode = useModuleSyncMode(SystemModuleCode.BODY_METRIC)
  const authStore = useAuthStore()

  const isLoading = ref(false)
  const hasFetched = ref(false)
  const data = ref<WeightTrendResponse | null>(null)
  const filters = ref<WeightTrendFilters>(buildDefaultFilters())
  const appliedQuery = ref<WeightTrendFilters | null>(null)

  const hasPendingFilterChange = computed(() => {
    if (!appliedQuery.value) return false
    return (
      filters.value.startDate !== appliedQuery.value.startDate ||
      filters.value.endDate !== appliedQuery.value.endDate
    )
  })

  const hasData = computed(() => Boolean(data.value?.daily.some((row) => row.weight !== null)))

  const fetchGuard = useAnalyticsFetchGuard()

  const fetchData = async () => {
    const { startDate, endDate } = filters.value
    if (!warnIfAnalyticsRangeTooLong(startDate, endDate)) return

    isLoading.value = true
    try {
      const result = await fetchGuard.run(
        async () => {
          if (bodyMetricSyncMode.shouldReadLocalMirror.value) {
            const records = await offlineDb.bodyMetricMirror.toArray()
            const userUuid = authStore.user?.user_uuid
            const snapshot = userUuid ? await readProfileSnapshot(userUuid) : null
            return {
              kind: 'local' as const,
              payload: computeWeightTrend(
                records,
                snapshot
                  ? {
                      targetWeightKg: snapshot.targetWeightKg,
                      goalType: snapshot.goalType as WeightTrendProfileSnapshot['goalType'],
                    }
                  : null,
                startDate,
                endDate,
              ),
            }
          }
          return {
            kind: 'api' as const,
            response: await analyticsAPI.getWeightTrend({
              start_date: startDate,
              end_date: endDate,
            }),
          }
        },
        () => {
          isLoading.value = false
          hasFetched.value = true
        },
      )
      if (!result.ok) return

      if (result.value.kind === 'local') {
        data.value = result.value.payload
      } else {
        const response = result.value.response
        // 2xx＋result:false 也當失敗，交給 catch 清掉舊資料並提示
        if (!response.result || !response.data) {
          throw new Error(response.message || '載入體重趨勢失敗')
        }
        data.value = response.data
      }
      appliedQuery.value = { startDate, endDate }
    } catch (error) {
      data.value = null
      appliedQuery.value = null
      // 本機計算路徑的例外（IndexedDB 讀取、計算）不是 AppError，也必須讓使用者看到失敗
      showUnexpectedErrorToast(error, '載入體重趨勢失敗，請稍後再試')
    }
  }

  const updateFilters = (patch: Partial<WeightTrendFilters>) => {
    filters.value = { ...filters.value, ...patch }
  }

  const applyPresetDays = async (days: number) => {
    filters.value = buildDefaultFilters(days)
    await fetchData()
  }

  const resetFilters = async () => {
    filters.value = buildDefaultFilters()
    await fetchData()
  }

  return {
    filters,
    data,
    isLoading,
    hasFetched,
    hasPendingFilterChange,
    hasData,
    fetchData,
    updateFilters,
    applyPresetDays,
    resetFilters,
  }
}
