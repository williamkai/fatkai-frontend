<script setup lang="ts">
import { INSIGHTS_BODY_CLASS, INSIGHTS_TITLE_CLASS } from '../../constants/insightsTypography'
import type { WeightTrendWeekly } from '../../types'
import { buildWeightTrendWeeklyChartModel } from '../../utils/weightTrendChartOptions'

const props = defineProps<{
  weekly: WeightTrendWeekly[]
}>()

const themeStore = useThemeStore()

const chartModel = computed(() => buildWeightTrendWeeklyChartModel(props.weekly, themeStore.isDark))
const hasData = computed(() => chartModel.value.comparablePointCount >= 1)
</script>

<template>
  <BaseCard class="p-4 md:p-6 space-y-3">
    <div class="space-y-1">
      <h3 :class="INSIGHTS_TITLE_CLASS">每週變化</h3>
      <p :class="[INSIGHTS_BODY_CLASS, 'text-center text-gray-400 dark:text-zinc-500']">
        每週平均體重與上週平均的差（週一起算）
      </p>
    </div>
    <BaseEmptyState
      v-if="!hasData"
      icon="📊"
      title="尚無可比較的週資料"
      description="需要連續兩週都有體重紀錄才能比較週變化。"
    />
    <BaseChart
      aria-label="每週體重變化圖"
      v-else
      :key="`weekly-${chartModel.categories.length}`"
      type="bar"
      height="280"
      :categories="chartModel.categories"
      :series="chartModel.series"
      :options="chartModel.options"
    />
  </BaseCard>
</template>
