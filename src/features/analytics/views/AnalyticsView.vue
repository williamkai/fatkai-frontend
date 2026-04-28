<script setup lang="ts">
import { SystemModuleCode } from '@/core/types'
import AnalyticsModuleTabs from '../components/AnalyticsModuleTabs.vue'
import WorkoutAnalyticsToolbar from '../components/WorkoutAnalyticsToolbar.vue'
import WorkoutAnalyticsSummary from '../components/WorkoutAnalyticsSummary.vue'
import WorkoutAnalyticsTrendCharts from '../components/WorkoutAnalyticsTrendCharts.vue'
import { useAnalyticsWorkout } from '../composables/useAnalyticsWorkout'
import type { AnalyticsDataTab, SummaryExerciseButtonItem } from '../types'

const authStore = useAuthStore()
const activeTab = ref<AnalyticsDataTab>('workout')
const trendMetricMode = ref<'weight' | 'volume' | 'both'>('both')
const selectedSummaryKey = ref('')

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

const trendYAxisTitle = computed(() => {
  if (trendMetricMode.value === 'weight') return '重量 (kg)'
  if (trendMetricMode.value === 'volume') return '總容量'
  return '重量 / 容量'
})

const summaryExerciseButtons = computed<SummaryExerciseButtonItem[]>(() => {
  return summaryPartGroups.value.flatMap((group) =>
    group.exercises.map((exercise) => ({
      key: `${group.partName}::${exercise.exerciseId}`,
      label: `${group.partName}｜${exercise.exerciseName}`,
      partName: group.partName,
      exercise,
    })),
  )
})

const activeSummaryExerciseItem = computed(() => {
  return summaryExerciseButtons.value.find((item) => item.key === selectedSummaryKey.value) ?? null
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

watch(summaryExerciseButtons, (buttons) => {
  if (buttons.length === 0) {
    selectedSummaryKey.value = ''
    return
  }
  const firstButton = buttons[0]
  if (!firstButton) {
    selectedSummaryKey.value = ''
    return
  }
  if (!buttons.some((item) => item.key === selectedSummaryKey.value)) {
    selectedSummaryKey.value = firstButton.key
  }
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
            <WorkoutAnalyticsSummary
              v-model:selected-summary-key="selectedSummaryKey"
              :summary="summary"
              :has-dashboard-data="hasDashboardData"
              :summary-exercise-buttons="summaryExerciseButtons"
            />

            <BaseCard v-if="!hasDashboardData || !activeSummaryExerciseItem">
              <BaseEmptyState
                icon="📊"
                title="目前沒有符合條件的分析資料"
                description="請調整日期範圍或篩選條件後再查詢。"
              />
            </BaseCard>
            <BaseCard v-else class="space-y-4">
              <div class="font-bold text-base text-center">
                {{ activeSummaryExerciseItem.partName }}｜{{ activeSummaryExerciseItem.exercise.exerciseName }}
              </div>
              <div
                v-if="activeSummaryExerciseItem.exercise.dates.length === 0"
                class="text-sm text-gray-500 dark:text-zinc-400"
              >
                此動作目前沒有可顯示資料。
              </div>
              <div v-else class="overflow-x-auto">
                <table class="min-w-max w-full text-sm">
                  <thead>
                    <tr class="border-b border-gray-200 dark:border-zinc-700">
                      <th class="text-left font-bold py-2 pr-4 sticky left-0 bg-white dark:bg-zinc-800">
                        日期
                      </th>
                      <th
                        v-for="date in activeSummaryExerciseItem.exercise.dates"
                        :key="date"
                        class="text-left font-bold py-2 pr-4 whitespace-nowrap"
                      >
                        {{ date }}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="row in activeSummaryExerciseItem.exercise.rows"
                      :key="row.metricLabel"
                      class="border-b border-gray-100 dark:border-zinc-700/60"
                    >
                      <td
                        class="py-2 pr-4 font-bold text-gray-700 dark:text-zinc-300 sticky left-0 bg-white dark:bg-zinc-800"
                      >
                        {{ row.metricLabel }}
                      </td>
                      <td
                        v-for="(value, index) in row.values"
                        :key="`${row.metricLabel}-${activeSummaryExerciseItem.exercise.dates[index]}`"
                        class="py-2 pr-4 whitespace-nowrap"
                      >
                        {{ value ?? '-' }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <WorkoutAnalyticsTrendCharts
                v-model="trendMetricMode"
                :chart="activeSummaryTrendChart"
                :y-axis-title="trendYAxisTitle"
              />
            </BaseCard>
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
