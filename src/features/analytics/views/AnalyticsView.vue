<script setup lang="ts">
import { SystemModuleCode } from '@/core/types'
import type {
  AnalyticsDataTab,
  DietAnalyticsMonthBucket,
  DietMonthChartMode,
  WorkoutDetailViewMode,
} from '../types'

const DETAIL_VIEW_BUTTONS: ReadonlyArray<{ key: WorkoutDetailViewMode; label: string }> = [
  { key: 'table', label: '表格' },
  { key: 'chart', label: '趨勢圖' },
]

const authStore = useAuthStore()
const activeTab = ref<AnalyticsDataTab>('workout')
const trendMetricMode = ref<'weight' | 'volume' | 'both'>('both')
const detailViewMode = ref<WorkoutDetailViewMode>('table')
const selectedSummaryKey = ref('')

const canViewDietCard = computed(() => authStore.hasModule(SystemModuleCode.DIET_LOG))
const canViewWorkoutCard = computed(() => authStore.hasModule(SystemModuleCode.WORKOUT_LOG))
const canViewInsights = computed(
  () =>
    authStore.hasModule(SystemModuleCode.BODY_METRIC) &&
    authStore.hasModule(SystemModuleCode.DIET_LOG),
)

const {
  filters,
  metadata,
  summary,
  summaryPartGroups,
  exerciseTrendCharts,
  minWeightThresholds,
  isLoading,
  hasDashboardData,
  updateFilters,
  updateMinWeightThreshold,
  resetFilters,
  applyFilters,
} = useAnalyticsWorkout()

const {
  filters: dietFilters,
  data: dietData,
  chartMode: dietChartMode,
  selectedMonth: dietSelectedMonth,
  monthsInRange: dietMonthsInRange,
  querySpansMultipleYears: dietQuerySpansMultipleYears,
  isLoading: dietIsLoading,
  hasPendingFilterChange: dietHasPendingFilterChange,
  hasData: dietHasData,
  dailyForSelectedMonth: dietDailyForSelectedMonth,
  fetchData: dietFetchData,
  updateFilters: dietUpdateFilters,
  resetFilters: dietResetFilters,
  selectMonth: dietSelectMonth,
  clearMonth: dietClearMonth,
} = useAnalyticsDiet()

const {
  filters: insightsFilters,
  data: insightsData,
  isLoading: insightsIsLoading,
  hasPendingFilterChange: insightsHasPendingFilterChange,
  hasData: insightsHasData,
  hasFetched: insightsHasFetched,
  dietGapRanges: insightsDietGapRanges,
  verdictMessage: insightsVerdictMessage,
  canShowEnergyChart,
  canShowWeightChart,
  fetchData: insightsFetchData,
  updateFilters: insightsUpdateFilters,
  resetFilters: insightsResetFilters,
} = useAnalyticsInsights()

const dietMonthChartMode = ref<DietMonthChartMode>('calories')

const dietSelectedMonthBucket = computed((): DietAnalyticsMonthBucket | null => {
  if (!dietData.value || !dietSelectedMonth.value) return null
  const { year, month } = dietSelectedMonth.value
  return dietData.value.by_month.find((b) => b.year === year && b.month === month) ?? null
})

const tabButtons = computed<Array<{ key: AnalyticsDataTab; label: string; enabled: boolean }>>(
  () => [
    { key: 'workout', label: '健身分析', enabled: canViewWorkoutCard.value },
    { key: 'diet', label: '飲食分析', enabled: canViewDietCard.value },
    { key: 'insights', label: '綜合分析', enabled: canViewInsights.value },
  ],
)

const insightsShowEmpty = computed(() => {
  if (!insightsData.value) return true
  return insightsData.value.verdict.status === 'insufficient_data'
})

const applyThresholds = (thresholds: Record<number, number | null>) => {
  for (const [key, value] of Object.entries(thresholds)) {
    updateMinWeightThreshold(Number(key), value)
  }
}

const trendYAxisTitle = computed(() => {
  if (trendMetricMode.value === 'weight') return '重量 (kg)'
  if (trendMetricMode.value === 'volume') return '總容量'
  return '重量 / 容量'
})

const parseSummaryKey = (key: string): { partName: string; exerciseId: number } | null => {
  const separatorIndex = key.indexOf('::')
  if (separatorIndex <= 0) return null
  const partName = key.slice(0, separatorIndex)
  const exerciseId = Number(key.slice(separatorIndex + 2))
  if (!partName || !Number.isFinite(exerciseId)) return null
  return { partName, exerciseId }
}

const getFirstSummaryKey = (): string => {
  const firstGroup = summaryPartGroups.value[0]
  const firstExercise = firstGroup?.exercises[0]
  if (!firstGroup || !firstExercise) return ''
  return `${firstGroup.partName}::${firstExercise.exerciseId}`
}

const isSummaryKeyValid = (key: string): boolean => {
  const parsed = parseSummaryKey(key)
  if (!parsed) return false
  const group = summaryPartGroups.value.find((item) => item.partName === parsed.partName)
  return group?.exercises.some((exercise) => exercise.exerciseId === parsed.exerciseId) ?? false
}

const activeSummaryExerciseItem = computed(() => {
  const parsed = parseSummaryKey(selectedSummaryKey.value)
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

const activeSummaryTrendChart = computed(() => {
  const activeItem = activeSummaryExerciseItem.value
  if (!activeItem) return null

  const targetChart = exerciseTrendCharts.value.find(
    (chart) =>
      chart.exerciseId === activeItem.exercise.exerciseId && chart.partName === activeItem.partName,
  )
  if (!targetChart) return null

  if (trendMetricMode.value === 'both') return targetChart
  const modeSeriesName = trendMetricMode.value === 'weight' ? '最大重量 (kg)' : '總容量'
  return {
    ...targetChart,
    series: targetChart.series.filter((series) => series.name === modeSeriesName),
  }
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

watch(activeTab, (tab) => {
  if (tab === 'insights' && canViewInsights.value && !insightsHasFetched.value) {
    void insightsFetchData()
  }
})
</script>

<template>
  <div class="max-w-6xl mx-auto space-y-5 pb-24">
    <BasePageHeader
      title="統計分析"
      subtitle="健身、飲食與綜合熱量平衡"
      icon="/images/analytics/datagovernance.png"
      theme="indigo"
      layout="center"
    />

    <AnalyticsModuleTabs v-model="activeTab" :tabs="tabButtons" />

    <template v-if="activeTab === 'workout'">
      <BaseCard v-if="!canViewWorkoutCard">
        <BaseEmptyState
          icon="🔒"
          title="尚未開通健身分析"
          description="需要開通健身紀錄模組後，才能檢視健身分析報表。"
        />
      </BaseCard>

      <template v-else>
        <WorkoutAnalyticsToolbar
          :start-date="filters.startDate"
          :end-date="filters.endDate"
          :session-titles="filters.sessionTitles"
          :exercise-parts="filters.exerciseParts"
          :exercise-ids="filters.exerciseIds"
          :session-title-options="metadata?.session_titles ?? []"
          :exercise-part-options="metadata?.exercise_parts ?? []"
          :exercise-options="metadata?.exercises ?? []"
          :min-weight-thresholds="minWeightThresholds"
          :loading="isLoading"
          @update:start-date="updateFilters({ startDate: $event })"
          @update:end-date="updateFilters({ endDate: $event })"
          @update:session-titles="updateFilters({ sessionTitles: $event })"
          @update:exercise-parts="updateFilters({ exerciseParts: $event })"
          @update:exercise-ids="updateFilters({ exerciseIds: $event })"
          @update:min-weight-thresholds="applyThresholds"
          @search="applyFilters"
          @reset="resetFilters"
        />

        <div class="relative min-h-50">
          <BaseLoading :active="isLoading" text="計算健身分析資料中..." theme="indigo" />

          <div v-if="!isLoading" class="space-y-4">
            <WorkoutAnalyticsSummary
              v-model:selected-summary-key="selectedSummaryKey"
              :summary="summary"
              :has-dashboard-data="hasDashboardData"
              :summary-part-groups="summaryPartGroups"
            />

            <BaseCard v-if="!hasDashboardData || !activeSummaryExerciseItem">
              <BaseEmptyState
                icon="📊"
                title="目前沒有符合條件的分析資料"
                description="請調整日期範圍或篩選條件後再查詢。"
              />
            </BaseCard>
            <BaseCard v-else no-padding class="p-4 md:p-6 space-y-4">
              <div class="font-bold text-base text-center">
                {{ activeSummaryExerciseItem.partName }}｜{{
                  activeSummaryExerciseItem.exercise.exerciseName
                }}
              </div>
              <div class="flex flex-wrap justify-center gap-2">
                <button
                  v-for="mode in DETAIL_VIEW_BUTTONS"
                  :key="mode.key"
                  type="button"
                  class="px-3 py-1.5 rounded-lg text-sm font-bold border transition-all"
                  :class="
                    detailViewMode === mode.key
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-indigo-50 dark:hover:bg-zinc-800'
                  "
                  @click="detailViewMode = mode.key"
                >
                  {{ mode.label }}
                </button>
              </div>

              <WorkoutAnalyticsExerciseTable
                v-if="detailViewMode === 'table'"
                :exercise="activeSummaryExerciseItem.exercise"
              />
              <WorkoutAnalyticsTrendCharts
                v-else
                v-model="trendMetricMode"
                :chart="activeSummaryTrendChart"
                :y-axis-title="trendYAxisTitle"
              />
            </BaseCard>
          </div>
        </div>
      </template>
    </template>

    <template v-else-if="activeTab === 'diet'">
      <BaseCard v-if="!canViewDietCard">
        <BaseEmptyState
          icon="🔒"
          title="尚未開通飲食分析"
          description="需要開通飲食紀錄模組後，才能檢視飲食分析報表。"
        />
      </BaseCard>

      <template v-else>
        <DietAnalyticsToolbar
          :start-date="dietFilters.startDate"
          :end-date="dietFilters.endDate"
          :loading="dietIsLoading"
          @update:start-date="dietUpdateFilters({ startDate: $event })"
          @update:end-date="dietUpdateFilters({ endDate: $event })"
          @search="dietFetchData"
          @reset="dietResetFilters"
        />

        <p
          v-if="dietHasPendingFilterChange"
          class="text-sm text-center text-amber-700 dark:text-amber-400"
        >
          日期已變更，請按「套用篩選」更新分析
        </p>

        <div class="relative min-h-50">
          <BaseLoading :active="dietIsLoading" text="計算飲食分析資料中..." theme="indigo" />

          <div v-if="!dietIsLoading" class="space-y-4">
            <BaseCard v-if="!dietHasData">
              <BaseEmptyState
                icon="🍽️"
                title="目前沒有符合條件的飲食紀錄"
                description="請調整日期範圍後再查詢。"
              />
            </BaseCard>

            <template v-else-if="dietData">
              <DietAnalyticsMonthStrip
                :by-month="dietData.by_month"
                :selected-month="dietSelectedMonth"
                :months-in-range="dietMonthsInRange"
                :spans-multiple-years="dietQuerySpansMultipleYears"
                :query-start-date="dietFilters.startDate"
                :query-end-date="dietFilters.endDate"
                @select="dietSelectMonth"
                @clear="dietClearMonth"
              />

              <DietAnalyticsPeriodSummary
                :meta="dietData.meta"
                :stats="dietData.stats"
                :selected-month="dietSelectedMonth"
                :month-bucket="dietSelectedMonthBucket"
              />

              <DietAnalyticsMonthCalendar
                v-if="dietSelectedMonth"
                :year="dietSelectedMonth.year"
                :month="dietSelectedMonth.month"
                :daily="dietDailyForSelectedMonth"
              />

              <DietAnalyticsChart
                v-model:month-chart-mode="dietMonthChartMode"
                v-model:chart-mode="dietChartMode"
                :by-month="dietData.by_month"
                :daily="dietDailyForSelectedMonth"
                :selected-month="dietSelectedMonth"
                :months-in-range="dietMonthsInRange"
                :query-start-date="dietFilters.startDate"
                :query-end-date="dietFilters.endDate"
              />
            </template>
          </div>
        </div>
      </template>
    </template>

    <template v-else-if="activeTab === 'insights'">
      <BaseCard v-if="!canViewInsights">
        <BaseEmptyState
          icon="🔒"
          title="尚未開通綜合分析"
          description="需要同時開通身體數據與飲食紀錄模組，才能檢視熱量平衡與體重推估。"
        />
      </BaseCard>

      <template v-else>
        <InsightsAnalyticsToolbar
          :start-date="insightsFilters.startDate"
          :end-date="insightsFilters.endDate"
          :loading="insightsIsLoading"
          @update:start-date="insightsUpdateFilters({ startDate: $event })"
          @update:end-date="insightsUpdateFilters({ endDate: $event })"
          @search="insightsFetchData"
          @reset="insightsResetFilters"
        />

        <p
          v-if="insightsHasPendingFilterChange"
          class="text-base text-center text-amber-700 dark:text-amber-400"
        >
          日期已變更，請按「套用篩選」更新分析
        </p>

        <div class="relative min-h-50">
          <BaseLoading :active="insightsIsLoading" text="計算綜合分析資料中..." theme="indigo" />

          <div v-if="!insightsIsLoading && insightsData" class="space-y-4">
            <InsightsVerdictBanner
              :status="insightsData.verdict.status"
              :message="insightsVerdictMessage"
            />

            <InsightsMetaSummary :meta="insightsData.meta" />

            <div
              v-if="insightsData.energy || insightsData.weight || insightsData.reference"
              class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              <InsightsEnergySummary
                v-if="insightsData.energy"
                :energy="insightsData.energy"
                :locf-bmr-kcal="insightsData.tdee_calibration?.locf_bmr_kcal ?? null"
              />
              <InsightsWeightSummary
                v-if="insightsData.weight"
                :weight="insightsData.weight"
                :effective-end-date="insightsData.meta.effective_end_date"
              />
              <InsightsReferenceSummary
                v-if="insightsData.reference"
                :reference="insightsData.reference"
                :weight="insightsData.weight"
              />
            </div>

            <BaseCard v-if="insightsShowEmpty">
              <BaseEmptyState
                icon="📋"
                title="資料尚不足以完整分析"
                :description="insightsVerdictMessage"
              />
            </BaseCard>

            <template v-if="insightsHasData">
              <InsightsEnergyChart
                :daily="insightsData.daily"
                :diet-gap-ranges="insightsDietGapRanges"
                :tdee-confidence="insightsData.tdee_calibration?.confidence ?? null"
                :goal-progress="insightsData.goal_progress"
                :can-show="canShowEnergyChart"
              />

              <InsightsWeightChart
                v-if="canShowWeightChart"
                :daily="insightsData.daily"
                :meta="insightsData.meta"
                :goal-progress="insightsData.goal_progress"
              />

              <InsightsGoalProgressCard
                v-if="insightsData.goal_progress"
                :goal-progress="insightsData.goal_progress"
              />

              <InsightsTdeeCalibrationCard
                v-if="insightsData.tdee_calibration"
                :calibration="insightsData.tdee_calibration"
              />
            </template>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>
