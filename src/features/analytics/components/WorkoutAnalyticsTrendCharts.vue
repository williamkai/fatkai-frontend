<script setup lang="ts">
import BaseChart from '@/components/Base/BaseChart.vue'
import type { ExerciseTrendChartModel, TrendMetricMode } from '../types'

const METRIC_MODE_BUTTONS: ReadonlyArray<{ key: TrendMetricMode; label: string }> = [
  { key: 'weight', label: '重量' },
  { key: 'volume', label: '容量' },
  { key: 'both', label: '雙序列' },
]

defineProps<{
  charts: ExerciseTrendChartModel[]
  yAxisTitle: string
}>()

const trendMetricMode = defineModel<TrendMetricMode>({ required: true })
</script>

<template>
  <div class="space-y-4">
    <BaseCard>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h3 class="font-bold text-lg">指標模式</h3>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="mode in METRIC_MODE_BUTTONS"
            :key="mode.key"
            type="button"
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
      </div>
    </BaseCard>

    <BaseCard v-for="chart in charts" :key="`${chart.partName}-${chart.exerciseId}`">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-3">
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
            yaxis: [{ title: { text: yAxisTitle } }],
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
</template>
