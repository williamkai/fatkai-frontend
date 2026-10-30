import { offlineDb } from '@/offline/storage/db'
import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { todayTpeYmd } from '@/core/utils/date'
import { SystemModuleCode } from '@/core/types'
import {
  buildWorkoutFilterMetadata,
  computeWorkoutDashboard,
} from '../offline/workoutDashboardCompute'
import { analyticsAPI } from '../api'
import type {
  ExerciseTrendChartModel,
  AnalyticsExerciseTrendGroup,
  AnalyticsPartProgressSummary,
  ExerciseThresholdMap,
  SummaryPartGroup,
  SummaryPivotExercise,
  AnalyticsWorkoutAggregationParams,
  AnalyticsWorkoutDashboardResponse,
  AnalyticsWorkoutFilterMetadataResponse,
  TrendMetricMode,
  WorkoutDetailViewMode,
  AnalyticsWorkoutSetDetail,
} from '../types'
import { getYearStart, warnIfAnalyticsRangeTooLong } from '../utils/analyticsDateRange'
import { VOLUME_SERIES_NAME, WEIGHT_SERIES_NAME } from '../utils/workoutTrendChartAxis'
import {
  buildWorkoutSummarySelectionKey,
  parseWorkoutSummarySelectionKey,
} from '../utils/workoutSummarySelectionKey'

interface WorkoutAnalyticsFiltersState {
  startDate: string
  endDate: string
  sessionTitles: string[]
  exerciseParts: string[]
  exerciseIds: number[]
}

interface WorkoutAnalyticsTableRow {
  partName: string
  exerciseName: string
  recordDate: string
  maxWeight: number
  totalVolume: number
  avgWeight: number
  totalSets: number
}

export interface WorkoutAnalyticsActiveSummaryItem {
  key: string
  label: string
  partName: string
  exercise: SummaryPivotExercise
}

export interface UseAnalyticsWorkoutReturn {
  filters: Ref<WorkoutAnalyticsFiltersState>
  metadata: Ref<AnalyticsWorkoutFilterMetadataResponse | null>
  dashboard: Ref<AnalyticsWorkoutDashboardResponse | null>
  summary: ComputedRef<{ totalParts: number; totalExercises: number; totalRecords: number }>
  tableRows: ComputedRef<WorkoutAnalyticsTableRow[]>
  exerciseTrendGroups: ComputedRef<AnalyticsExerciseTrendGroup[]>
  exerciseTrendCharts: ComputedRef<ExerciseTrendChartModel[]>
  summaryPartGroups: ComputedRef<SummaryPartGroup[]>
  minWeightThresholds: Ref<ExerciseThresholdMap>
  hasError: ComputedRef<boolean>
  isLoading: ComputedRef<boolean>
  hasDashboardData: ComputedRef<boolean>
  selectedSummaryKey: Ref<string>
  detailViewMode: Ref<WorkoutDetailViewMode>
  trendMetricMode: Ref<TrendMetricMode>
  activeSummaryExerciseItem: ComputedRef<WorkoutAnalyticsActiveSummaryItem | null>
  activeSummaryTrendChart: ComputedRef<ExerciseTrendChartModel | null>
  trendYAxisTitle: ComputedRef<string>
  updateFilters: (patch: Partial<WorkoutAnalyticsFiltersState>) => void
  updateMinWeightThreshold: (exerciseId: number, value: number | null) => void
  applyMinWeightThresholds: (thresholds: Record<number, number | null>) => void
  resetFilters: () => Promise<void>
  applyFilters: () => Promise<void>
  fetchMetadata: () => Promise<void>
  fetchDashboard: () => Promise<void>
}

export function useAnalyticsWorkout(): UseAnalyticsWorkoutReturn {
  // 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好，見 useModuleSyncMode.ts
  const { shouldReadLocalMirror: shouldUseLocalMirror } = useModuleSyncMode(
    SystemModuleCode.WORKOUT_LOG,
  )
  const metadataError = ref(false)
  const dashboardError = ref(false)
  const hasError = computed(() => metadataError.value || dashboardError.value)
  const loadingMetadata = ref(false)
  const loadingDashboard = ref(false)
  const metadata = ref<AnalyticsWorkoutFilterMetadataResponse | null>(null)
  const metadataGuard = useAnalyticsFetchGuard()
  const dashboardGuard = useAnalyticsFetchGuard()
  const dashboard = ref<AnalyticsWorkoutDashboardResponse | null>(null)
  const filters = ref<WorkoutAnalyticsFiltersState>({
    startDate: getYearStart(),
    endDate: todayTpeYmd(),
    sessionTitles: [],
    exerciseParts: [],
    exerciseIds: [],
  })
  const minWeightThresholds = ref<ExerciseThresholdMap>({})

  const selectedSummaryKey = ref('')
  const detailViewMode = ref<WorkoutDetailViewMode>('table')
  const trendMetricMode = ref<TrendMetricMode>('both')

  const isLoading = computed(() => loadingMetadata.value || loadingDashboard.value)

  const hasDashboardData = computed(() => {
    return Boolean(dashboard.value && dashboard.value.parts_progress.length > 0)
  })

  const summary = computed(() => {
    if (!dashboard.value) {
      return { totalParts: 0, totalExercises: 0, totalRecords: 0 }
    }

    const totalParts = dashboard.value.parts_progress.length
    let totalExercises = 0
    let totalRecords = 0
    for (const part of dashboard.value.parts_progress) {
      totalExercises += part.exercises.length
      for (const exercise of part.exercises) {
        totalRecords += exercise.daily_records.length
      }
    }

    return { totalParts, totalExercises, totalRecords }
  })

  const tableRows = computed<WorkoutAnalyticsTableRow[]>(() => {
    if (!dashboard.value) return []

    const rows: WorkoutAnalyticsTableRow[] = []
    for (const part of dashboard.value.parts_progress) {
      rows.push(...convertPartToRows(part))
    }
    return rows
  })

  const exerciseTrendGroups = computed<AnalyticsExerciseTrendGroup[]>(() => {
    if (!dashboard.value) return []
    const groups: AnalyticsExerciseTrendGroup[] = []
    for (const part of dashboard.value.parts_progress) {
      const partName = part.part_name ?? '未分類'
      for (const exercise of part.exercises) {
        groups.push({
          partName,
          exerciseId: exercise.exercise_id,
          exerciseName: exercise.exercise_name,
          records: [...exercise.daily_records].sort((a, b) =>
            a.record_date.localeCompare(b.record_date),
          ),
        })
      }
    }
    return groups
  })

  const exerciseTrendCharts = computed<ExerciseTrendChartModel[]>(() => {
    return exerciseTrendGroups.value.map((group) => {
      const categories = group.records.map((record) => record.record_date)
      const maxWeightSeries = group.records.map((record) =>
        Number.isFinite(record.max_weight) ? record.max_weight : null,
      )
      const totalVolumeSeries = group.records.map((record) =>
        Number.isFinite(record.total_volume) ? record.total_volume : null,
      )

      return {
        partName: group.partName,
        exerciseId: group.exerciseId,
        exerciseName: group.exerciseName,
        categories,
        series: [
          { name: WEIGHT_SERIES_NAME, data: maxWeightSeries },
          { name: VOLUME_SERIES_NAME, data: totalVolumeSeries },
        ],
      }
    })
  })

  const summaryPartGroups = computed<SummaryPartGroup[]>(() => {
    if (!dashboard.value) return []

    return dashboard.value.parts_progress.map((part) => {
      const partName = part.part_name ?? '未分類'
      const exercises = part.exercises.map((exercise) => {
        const sortedRecords = [...exercise.daily_records].sort((a, b) =>
          a.record_date.localeCompare(b.record_date),
        )
        const dates = sortedRecords.map((record) => record.record_date)

        return {
          exerciseId: exercise.exercise_id,
          exerciseName: exercise.exercise_name,
          dates,
          rows: [
            { metricLabel: '最大重量', values: sortedRecords.map((record) => record.max_weight) },
            { metricLabel: '總容量', values: sortedRecords.map((record) => record.total_volume) },
            { metricLabel: '平均重量', values: sortedRecords.map((record) => record.avg_weight) },
            { metricLabel: '總組數', values: sortedRecords.map((record) => record.total_sets) },
          ],
          dailyRecords: sortedRecords.map((record) => ({
            ...record,
            sets: [...record.sets].sort(compareWorkoutDashboardSets),
          })),
        }
      })

      return { partName, exercises }
    })
  })

  const getFirstSummaryKey = (): string => {
    const firstGroup = summaryPartGroups.value[0]
    const firstExercise = firstGroup?.exercises[0]
    if (!firstGroup || !firstExercise) return ''
    return buildWorkoutSummarySelectionKey(firstGroup.partName, firstExercise.exerciseId)
  }

  const isSummaryKeyValid = (key: string): boolean => {
    const parsed = parseWorkoutSummarySelectionKey(key)
    if (!parsed) return false
    const group = summaryPartGroups.value.find((item) => item.partName === parsed.partName)
    return group?.exercises.some((exercise) => exercise.exerciseId === parsed.exerciseId) ?? false
  }

  const activeSummaryExerciseItem = computed((): WorkoutAnalyticsActiveSummaryItem | null => {
    const parsed = parseWorkoutSummarySelectionKey(selectedSummaryKey.value)
    if (!parsed) return null

    const group = summaryPartGroups.value.find((item) => item.partName === parsed.partName)
    const exercise = group?.exercises.find((item) => item.exerciseId === parsed.exerciseId)
    if (!group || !exercise) return null

    return {
      key: selectedSummaryKey.value,
      label: `${group.partName}｜${exercise.exerciseName}`,
      partName: group.partName,
      exercise,
    }
  })

  const activeSummaryTrendChart = computed((): ExerciseTrendChartModel | null => {
    const activeItem = activeSummaryExerciseItem.value
    if (!activeItem) return null

    const targetChart = exerciseTrendCharts.value.find(
      (chart) =>
        chart.exerciseId === activeItem.exercise.exerciseId &&
        chart.partName === activeItem.partName,
    )
    if (!targetChart) return null

    if (trendMetricMode.value === 'both') return targetChart
    const modeSeriesName =
      trendMetricMode.value === 'weight' ? WEIGHT_SERIES_NAME : VOLUME_SERIES_NAME
    return {
      ...targetChart,
      series: targetChart.series.filter((series) => series.name === modeSeriesName),
    }
  })

  const trendYAxisTitle = computed(() => {
    if (trendMetricMode.value === 'weight') return '重量 (kg)'
    if (trendMetricMode.value === 'volume') return '總容量'
    return '重量 / 容量'
  })

  watch(summaryPartGroups, (groups) => {
    if (groups.length === 0) {
      selectedSummaryKey.value = ''
      return
    }
    if (!isSummaryKeyValid(selectedSummaryKey.value)) {
      selectedSummaryKey.value = getFirstSummaryKey()
    }
  })

  const updateFilters = (patch: Partial<WorkoutAnalyticsFiltersState>) => {
    const nextFilters = { ...filters.value, ...patch }
    filters.value = nextFilters
    minWeightThresholds.value = filterThresholdsByExercises(
      minWeightThresholds.value,
      nextFilters.exerciseIds,
    )
  }

  const updateMinWeightThreshold = (exerciseId: number, value: number | null) => {
    if (!filters.value.exerciseIds.includes(exerciseId)) return
    minWeightThresholds.value = {
      ...minWeightThresholds.value,
      [exerciseId]: value,
    }
  }

  const applyMinWeightThresholds = (thresholds: Record<number, number | null>) => {
    for (const [key, value] of Object.entries(thresholds)) {
      updateMinWeightThreshold(Number(key), value)
    }
  }

  const resetFilters = async () => {
    filters.value = {
      startDate: getYearStart(),
      endDate: todayTpeYmd(),
      sessionTitles: [],
      exerciseParts: [],
      exerciseIds: [],
    }
    minWeightThresholds.value = {}
    await fetchMetadata()
    await fetchDashboard()
  }

  const fetchMetadata = async () => {
    const { startDate, endDate } = filters.value
    if (!warnIfAnalyticsRangeTooLong(startDate, endDate)) {
      return
    }
    metadataError.value = false
    loadingMetadata.value = true
    try {
      const result = await metadataGuard.run(
        async () => {
          if (shouldUseLocalMirror.value) {
            return {
              kind: 'local' as const,
              records: await Promise.all([
                offlineDb.workoutSessionMirror.toArray(),
                offlineDb.exerciseCatalogMirror.toArray(),
              ]),
            }
          }
          return {
            kind: 'api' as const,
            response: await analyticsAPI.getWorkoutFiltersMetadata({
              start_date: filters.value.startDate,
              end_date: filters.value.endDate,
            }),
          }
        },
        () => {
          loadingMetadata.value = false
        },
      )
      if (!result.ok) return

      if (result.value.kind === 'local') {
        const [records, catalog] = result.value.records
        metadata.value = buildWorkoutFilterMetadata(records, catalog, startDate, endDate)
        return
      }
      const response = result.value.response
      // 2xx＋result:false 也當失敗，交給 catch 清掉舊資料並提示（比照 body-metric）
      if (!response.result || !response.data) {
        throw new Error(response.message || '載入篩選資料失敗')
      }
      metadata.value = response.data
    } catch (error) {
      metadataError.value = true
      metadata.value = null
      showComposableApiErrorToast(error, '載入篩選資料失敗，請稍後再試')
    }
  }

  const fetchDashboard = async () => {
    const { startDate, endDate } = filters.value
    if (!warnIfAnalyticsRangeTooLong(startDate, endDate)) {
      return
    }
    dashboardError.value = false
    loadingDashboard.value = true
    try {
      const payload = buildDashboardParams(filters.value, minWeightThresholds.value)
      const result = await dashboardGuard.run(
        async () => {
          if (shouldUseLocalMirror.value) {
            return {
              kind: 'local' as const,
              records: await Promise.all([
                offlineDb.workoutSessionMirror.toArray(),
                offlineDb.exerciseCatalogMirror.toArray(),
              ]),
            }
          }
          return { kind: 'api' as const, response: await analyticsAPI.getWorkoutDashboard(payload) }
        },
        () => {
          loadingDashboard.value = false
        },
      )
      if (!result.ok) return

      if (result.value.kind === 'local') {
        const [records, catalog] = result.value.records
        dashboard.value = computeWorkoutDashboard(records, payload, catalog)
        return
      }
      const response = result.value.response
      if (!response.result || !response.data) {
        throw new Error(response.message || '載入健身分析資料失敗')
      }
      dashboard.value = response.data
    } catch (error) {
      dashboardError.value = true
      dashboard.value = null
      showComposableApiErrorToast(error, '載入健身分析資料失敗，請稍後再試')
    }
  }

  const authStore = useAuthStore()

  onMounted(async () => {
    if (!authStore.hasModule(SystemModuleCode.WORKOUT_LOG)) return
    await fetchMetadata()
    await fetchDashboard()
  })

  return {
    filters,
    metadata,
    dashboard,
    summary,
    tableRows,
    exerciseTrendGroups,
    exerciseTrendCharts,
    summaryPartGroups,
    minWeightThresholds,
    hasError,
    isLoading,
    hasDashboardData,
    selectedSummaryKey,
    detailViewMode,
    trendMetricMode,
    activeSummaryExerciseItem,
    activeSummaryTrendChart,
    trendYAxisTitle,
    updateFilters,
    updateMinWeightThreshold,
    applyMinWeightThresholds,
    resetFilters,
    applyFilters: async () => {
      await fetchMetadata()
      await fetchDashboard()
    },
    fetchMetadata,
    fetchDashboard,
  }
}

function buildDashboardParams(
  filters: WorkoutAnalyticsFiltersState,
  thresholdMap: ExerciseThresholdMap,
): AnalyticsWorkoutAggregationParams {
  const minWeightThresholds = buildThresholdPayload(filters.exerciseIds, thresholdMap)
  return {
    start_date: filters.startDate,
    end_date: filters.endDate,
    session_titles: filters.sessionTitles.length > 0 ? filters.sessionTitles : undefined,
    exercise_parts: filters.exerciseParts.length > 0 ? filters.exerciseParts : undefined,
    exercise_ids: filters.exerciseIds.length > 0 ? filters.exerciseIds : undefined,
    min_weight_thresholds:
      Object.keys(minWeightThresholds).length > 0
        ? (minWeightThresholds as Record<number, number>)
        : undefined,
  }
}

function buildThresholdPayload(
  exerciseIds: number[],
  source: ExerciseThresholdMap,
): Record<number, number> {
  const result: Record<number, number> = {}
  for (const exerciseId of exerciseIds) {
    const raw = source[exerciseId]
    if (raw === null || raw === undefined || Number.isNaN(raw)) continue
    if (raw > 0) {
      result[exerciseId] = raw
    }
  }
  return result
}

function filterThresholdsByExercises(
  source: ExerciseThresholdMap,
  exerciseIds: number[],
): ExerciseThresholdMap {
  const selectedSet = new Set<number>(exerciseIds)
  const next: ExerciseThresholdMap = {}
  for (const [key, value] of Object.entries(source)) {
    const exerciseId = Number(key)
    if (selectedSet.has(exerciseId)) {
      next[exerciseId] = value
    }
  }
  return next
}

function convertPartToRows(part: AnalyticsPartProgressSummary): WorkoutAnalyticsTableRow[] {
  const partName = part.part_name ?? '未分類'
  const rows: WorkoutAnalyticsTableRow[] = []
  for (const exercise of part.exercises) {
    for (const record of exercise.daily_records) {
      rows.push({
        partName,
        exerciseName: exercise.exercise_name,
        recordDate: record.record_date,
        maxWeight: record.max_weight,
        totalVolume: record.total_volume,
        avgWeight: record.avg_weight,
        totalSets: record.total_sets,
      })
    }
  }
  return rows
}

function compareWorkoutDashboardSets(
  a: AnalyticsWorkoutSetDetail,
  b: AnalyticsWorkoutSetDetail,
): number {
  const startTimeComparison = a.session_start_time.localeCompare(b.session_start_time)
  if (startTimeComparison !== 0) return startTimeComparison

  if (a.session_id !== b.session_id) {
    return a.session_id - b.session_id
  }

  if (a.set_order !== b.set_order) {
    return a.set_order - b.set_order
  }

  return a.set_id - b.set_id
}
