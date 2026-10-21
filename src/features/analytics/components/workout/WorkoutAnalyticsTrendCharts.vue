<script setup lang="ts">
import type { ApexOptions } from 'apexcharts'
import type { AnalyticsSegmentedControlOption } from '../AnalyticsSegmentedControl.vue'
import type { ExerciseTrendChartModel, TrendMetricMode } from '../../types'
import { buildWorkoutTrendChartOptions } from '../../utils/workoutTrendChartAxis'

const METRIC_MODE_OPTIONS: ReadonlyArray<AnalyticsSegmentedControlOption> = [
  { value: 'weight', label: '重量' },
  { value: 'volume', label: '容量' },
  { value: 'both', label: '雙序列' },
]

const props = defineProps<{
  chart: ExerciseTrendChartModel | null
  yAxisTitle: string
}>()

const trendMetricMode = defineModel<TrendMetricMode>({ required: true })

const handleMetricModeChange = (value: string): void => {
  trendMetricMode.value = value as TrendMetricMode
}

const chartOptions = computed<ApexOptions>(() => {
  if (!props.chart || props.chart.series.length === 0) {
    return { xaxis: { title: { text: '日期' } } }
  }
  return buildWorkoutTrendChartOptions(props.chart, trendMetricMode.value, props.yAxisTitle)
})
</script>

<template>
  <div class="space-y-4">
    <AnalyticsSegmentedControl
      :options="METRIC_MODE_OPTIONS"
      :model-value="trendMetricMode"
      :hover-inactive="false"
      @update:model-value="handleMetricModeChange"
    />

    <div v-if="chart">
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
          aria-label="訓練重量與容量趨勢圖"
          type="line"
          :height="280"
          :categories="chart.categories"
          :series="chart.series"
          :options="chartOptions"
        />
        <div class="text-xs text-gray-500 dark:text-zinc-400">
          最新日期：{{ chart.categories[chart.categories.length - 1] }}，共
          {{ chart.categories.length }} 筆資料
        </div>
      </div>
    </div>
    <BaseEmptyState
      v-else
      icon="📈"
      title="尚無可呈現的圖表資料"
      description="請先套用條件載入資料。"
    />
  </div>
</template>
