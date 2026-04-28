<script setup lang="ts">
import { SystemModuleCode } from '@/core/types'
import AnalyticsModuleTabs from '../components/AnalyticsModuleTabs.vue'
import WorkoutAnalyticsToolbar from '../components/WorkoutAnalyticsToolbar.vue'
import WorkoutAnalyticsSubTabs from '../components/WorkoutAnalyticsSubTabs.vue'
import WorkoutAnalyticsSummary from '../components/WorkoutAnalyticsSummary.vue'
import WorkoutAnalyticsTrendCharts from '../components/WorkoutAnalyticsTrendCharts.vue'
import { useAnalyticsWorkout } from '../composables/useAnalyticsWorkout'
import type { AnalyticsDataTab } from '../types'

const authStore = useAuthStore()
const activeTab = ref<AnalyticsDataTab>('workout')
const activeWorkoutTab = ref<'summary' | 'trend'>('summary')
const trendMetricMode = ref<'weight' | 'volume' | 'both'>('both')
const selectedSummaryPart = ref<string>('all')
const selectedSummaryExerciseId = ref<number | 'all'>('all')

const canViewDietCard = computed(() => authStore.hasModule(SystemModuleCode.DIET_LOG))
const canViewWorkoutCard = computed(() => authStore.hasModule(SystemModuleCode.WORKOUT_LOG))
const canViewBodyMetricCard = computed(() => authStore.hasModule(SystemModuleCode.BODY_METRIC))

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
  fetchMetadata,
  fetchDashboard,
} = useAnalyticsWorkout()

const applyFilters = async () => {
  await fetchMetadata()
  await fetchDashboard()
}

const tabButtons = computed<Array<{ key: AnalyticsDataTab; label: string; enabled: boolean }>>(
  () => [
    { key: 'workout', label: '健身分析', enabled: canViewWorkoutCard.value },
    { key: 'diet', label: '飲食分析', enabled: false },
    { key: 'body', label: '體態分析', enabled: false },
  ],
)

const applyThresholds = (thresholds: Record<number, number | null>) => {
  for (const [key, value] of Object.entries(thresholds)) {
    updateMinWeightThreshold(Number(key), value)
  }
}

const visibleTrendCharts = computed(() => {
  return exerciseTrendCharts.value.map((chart) => {
    if (trendMetricMode.value === 'both') return chart
    const modeSeriesName = trendMetricMode.value === 'weight' ? '最大重量 (kg)' : '總容量'
    return {
      ...chart,
      series: chart.series.filter((series) => series.name === modeSeriesName),
    }
  })
})

const trendYAxisTitle = computed(() => {
  if (trendMetricMode.value === 'weight') return '重量 (kg)'
  if (trendMetricMode.value === 'volume') return '總容量'
  return '重量 / 容量'
})

const summaryPartOptions = computed(() => {
  return [
    { label: '全部部位', value: 'all' },
    ...summaryPartGroups.value.map((group) => ({ label: group.partName, value: group.partName })),
  ]
})

const summaryExerciseOptions = computed(() => {
  const groups =
    selectedSummaryPart.value === 'all'
      ? summaryPartGroups.value
      : summaryPartGroups.value.filter((group) => group.partName === selectedSummaryPart.value)

  const unique = new Map<number, string>()
  for (const group of groups) {
    for (const exercise of group.exercises) {
      unique.set(exercise.exerciseId, exercise.exerciseName)
    }
  }
  return [
    { label: '全部動作', value: 'all' as const },
    ...Array.from(unique.entries()).map(([id, name]) => ({ label: name, value: id })),
  ]
})

const filteredSummaryPartGroups = computed(() => {
  const partFiltered =
    selectedSummaryPart.value === 'all'
      ? summaryPartGroups.value
      : summaryPartGroups.value.filter((group) => group.partName === selectedSummaryPart.value)

  if (selectedSummaryExerciseId.value === 'all') return partFiltered

  return partFiltered
    .map((group) => ({
      ...group,
      exercises: group.exercises.filter(
        (exercise) => exercise.exerciseId === selectedSummaryExerciseId.value,
      ),
    }))
    .filter((group) => group.exercises.length > 0)
})

watch(selectedSummaryPart, () => {
  selectedSummaryExerciseId.value = 'all'
})
</script>

<template>
  <div class="max-w-6xl mx-auto space-y-5 pb-24">
    <BasePageHeader
      title="統計分析"
      subtitle="健身與飲食總覽"
      icon="/public/images/analytics/data-governance.png"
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
            <WorkoutAnalyticsSubTabs v-model="activeWorkoutTab" />

            <WorkoutAnalyticsSummary
              v-if="activeWorkoutTab === 'summary'"
              v-model:selected-part="selectedSummaryPart"
              v-model:selected-exercise-id="selectedSummaryExerciseId"
              :summary="summary"
              :has-dashboard-data="hasDashboardData"
              :filtered-summary-part-groups="filteredSummaryPartGroups"
              :summary-part-options="summaryPartOptions"
              :summary-exercise-options="summaryExerciseOptions"
            />

            <BaseCard v-else-if="exerciseTrendCharts.length === 0">
              <BaseEmptyState
                icon="📈"
                title="尚無可呈現的圖表資料"
                description="請先套用條件載入資料。"
              />
            </BaseCard>

            <WorkoutAnalyticsTrendCharts
              v-else
              v-model="trendMetricMode"
              :charts="visibleTrendCharts"
              :y-axis-title="trendYAxisTitle"
            />
          </div>
        </div>
      </template>
    </template>

    <BaseCard v-else>
      <template #header>
        <h3 class="font-bold text-lg">
          {{ activeTab === 'diet' ? '飲食分析' : '體態分析' }}
        </h3>
      </template>
      <BaseEmptyState
        icon="🛠️"
        title="功能開發中"
        description="此分析模組後端尚未完成，待 API 就緒後會在此頁面啟用。"
      />
      <div class="mt-2 text-xs text-gray-500 dark:text-zinc-400">
        開通狀態：飲食 {{ canViewDietCard ? '可用' : '未開通' }} / 體態
        {{ canViewBodyMetricCard ? '可用' : '未開通' }}
      </div>
    </BaseCard>
  </div>
</template>
