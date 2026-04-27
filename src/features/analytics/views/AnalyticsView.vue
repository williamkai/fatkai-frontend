<script setup lang="ts">
import { SystemModuleCode } from '@/core/types'
import BaseChart from '@/components/Base/BaseChart.vue'
import WorkoutAnalyticsToolbar from '../components/WorkoutAnalyticsToolbar.vue'
import { useAnalyticsWorkout } from '../composables/useAnalyticsWorkout'
import type { AnalyticsDataTab, ExerciseTrendChartModel, TrendMetricMode } from '../types'

const authStore = useAuthStore()
const activeTab = ref<AnalyticsDataTab>('workout')
const activeWorkoutTab = ref<'summary' | 'trend'>('summary')
const trendMetricMode = ref<TrendMetricMode>('both')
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

const workoutSubTabs = [
  { key: 'summary', label: '總覽' },
  { key: 'trend', label: '動作趨勢' },
] as const

const metricModeButtons: Array<{ key: TrendMetricMode; label: string }> = [
  { key: 'weight', label: '重量' },
  { key: 'volume', label: '容量' },
  { key: 'both', label: '雙序列' },
]

const applyThresholds = (thresholds: Record<number, number | null>) => {
  for (const [key, value] of Object.entries(thresholds)) {
    updateMinWeightThreshold(Number(key), value)
  }
}

const visibleTrendCharts = computed<ExerciseTrendChartModel[]>(() => {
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

    <BaseCard>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="tab in tabButtons"
          :key="tab.key"
          :disabled="!tab.enabled"
          class="px-4 py-2 rounded-xl text-sm font-bold transition-all border"
          :class="
            activeTab === tab.key
              ? 'bg-indigo-600 text-white border-indigo-600'
              : tab.enabled
                ? 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-indigo-50 dark:hover:bg-zinc-800'
                : 'bg-gray-100 dark:bg-zinc-800 text-gray-400 border-gray-200 dark:border-zinc-700 cursor-not-allowed'
          "
          @click="tab.enabled && (activeTab = tab.key)"
        >
          {{ tab.label }}
        </button>
      </div>
    </BaseCard>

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
            <BaseCard>
              <div class="flex gap-2">
                <button
                  v-for="subTab in workoutSubTabs"
                  :key="subTab.key"
                  class="px-3 py-1.5 rounded-lg text-sm font-bold border transition-all"
                  :class="
                    activeWorkoutTab === subTab.key
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700'
                  "
                  @click="activeWorkoutTab = subTab.key"
                >
                  {{ subTab.label }}
                </button>
              </div>
            </BaseCard>

            <div v-if="activeWorkoutTab === 'summary'" class="space-y-4">
              <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <BaseCard>
                  <p class="text-xs text-gray-500 dark:text-zinc-400">訓練部位數</p>
                  <p class="text-2xl font-black text-indigo-600">{{ summary.totalParts }}</p>
                </BaseCard>
                <BaseCard>
                  <p class="text-xs text-gray-500 dark:text-zinc-400">涵蓋動作數</p>
                  <p class="text-2xl font-black text-indigo-600">{{ summary.totalExercises }}</p>
                </BaseCard>
                <BaseCard>
                  <p class="text-xs text-gray-500 dark:text-zinc-400">資料紀錄筆數</p>
                  <p class="text-2xl font-black text-indigo-600">{{ summary.totalRecords }}</p>
                </BaseCard>
              </div>

              <BaseCard v-if="hasDashboardData" class="space-y-4">
                <div class="flex items-center justify-between gap-3 flex-wrap">
                  <h3 class="font-bold text-lg">健身分析總覽（部位分組）</h3>
                  <div class="flex gap-2 flex-wrap">
                    <el-select v-model="selectedSummaryPart" style="width: 160px">
                      <el-option
                        v-for="option in summaryPartOptions"
                        :key="option.value"
                        :label="option.label"
                        :value="option.value"
                      />
                    </el-select>
                    <el-select v-model="selectedSummaryExerciseId" style="width: 180px">
                      <el-option
                        v-for="option in summaryExerciseOptions"
                        :key="String(option.value)"
                        :label="option.label"
                        :value="option.value"
                      />
                    </el-select>
                  </div>
                </div>

                <BaseEmptyState
                  v-if="filteredSummaryPartGroups.length === 0"
                  icon="🗂️"
                  title="目前篩選條件下沒有資料"
                  description="請調整部位或動作篩選條件。"
                />

                <el-collapse v-else>
                  <el-collapse-item
                    v-for="partGroup in filteredSummaryPartGroups"
                    :key="partGroup.partName"
                    :title="`${partGroup.partName}（${partGroup.exercises.length} 個動作）`"
                    :name="partGroup.partName"
                  >
                    <div class="space-y-3">
                      <BaseCard
                        v-for="exercise in partGroup.exercises"
                        :key="`${partGroup.partName}-${exercise.exerciseId}`"
                        :hoverable="false"
                        class="space-y-2"
                      >
                        <div class="font-bold text-base">{{ exercise.exerciseName }}</div>
                        <div
                          v-if="exercise.dates.length === 0"
                          class="text-sm text-gray-500 dark:text-zinc-400"
                        >
                          此動作目前沒有可顯示資料。
                        </div>
                        <div v-else class="overflow-x-auto">
                          <table class="min-w-max w-full text-sm">
                            <thead>
                              <tr class="border-b border-gray-200 dark:border-zinc-700">
                                <th class="text-left font-bold py-2 pr-4 sticky left-0 bg-white dark:bg-zinc-800">
                                  指標
                                </th>
                                <th
                                  v-for="date in exercise.dates"
                                  :key="date"
                                  class="text-left font-bold py-2 pr-4 whitespace-nowrap"
                                >
                                  {{ date }}
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr
                                v-for="row in exercise.rows"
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
                                  :key="`${row.metricLabel}-${exercise.dates[index]}`"
                                  class="py-2 pr-4 whitespace-nowrap"
                                >
                                  {{ value ?? '-' }}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </BaseCard>
                    </div>
                  </el-collapse-item>
                </el-collapse>
              </BaseCard>

              <BaseCard v-else>
                <BaseEmptyState
                  icon="📊"
                  title="目前沒有符合條件的分析資料"
                  description="請調整日期範圍或篩選條件後再查詢。"
                />
              </BaseCard>
            </div>

            <BaseCard v-else-if="exerciseTrendCharts.length === 0">
              <BaseEmptyState
                icon="📈"
                title="尚無可呈現的動作趨勢"
                description="請先套用條件載入資料。"
              />
            </BaseCard>

            <div v-else class="space-y-3">
              <BaseCard>
                <div class="flex flex-wrap gap-2">
                  <button
                    v-for="mode in metricModeButtons"
                    :key="mode.key"
                    class="px-3 py-1.5 rounded-lg text-sm font-bold border transition-all"
                    :class="
                      trendMetricMode === mode.key
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700'
                    "
                    @click="trendMetricMode = mode.key"
                  >
                    {{ mode.label }}
                  </button>
                </div>
              </BaseCard>

              <BaseCard
                v-for="chart in visibleTrendCharts"
                :key="`${chart.partName}-${chart.exerciseId}`"
              >
                <div class="flex items-center justify-between mb-3">
                  <h3 class="font-bold text-base">{{ chart.exerciseName }}</h3>
                  <span class="text-xs text-gray-500 dark:text-zinc-400">{{ chart.partName }}</span>
                </div>

                <div v-if="chart.series.length === 0">
                  <BaseEmptyState
                    icon="📭"
                    title="此模式下無可顯示序列"
                    description="請切換為其他模式（重量 / 容量 / 雙序列）。"
                  />
                </div>
                <div v-else-if="chart.categories.length < 2">
                  <BaseEmptyState
                    icon="📉"
                    title="資料點不足，暫時無法顯示趨勢圖"
                    description="至少需要 2 筆不同日期資料才能顯示走勢。"
                  />
                </div>
                <div v-else class="space-y-3">
                  <BaseChart
                    type="line"
                    :height="280"
                    :categories="chart.categories"
                    :series="chart.series"
                    :options="{
                      yaxis: [{ title: { text: trendYAxisTitle } }],
                      xaxis: { title: { text: '日期' } },
                    }"
                  />
                  <div class="text-xs text-gray-500 dark:text-zinc-400">
                    最新日期：{{ chart.categories[chart.categories.length - 1] }}，共
                    {{ chart.categories.length }} 筆資料
                  </div>
                </div>
              </BaseCard>
            </div>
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
