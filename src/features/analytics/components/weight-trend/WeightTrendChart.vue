<script setup lang="ts">
import { INSIGHTS_BODY_CLASS, INSIGHTS_TITLE_CLASS } from '../../constants/insightsTypography'
import type { WeightTrendDaily } from '../../types'
import { buildWeightTrendChartModel } from '../../utils/weightTrendChartOptions'

const props = defineProps<{
  daily: WeightTrendDaily[]
}>()

const themeStore = useThemeStore()

const chartModel = computed(() => buildWeightTrendChartModel(props.daily, themeStore.isDark))
const hasEnoughPoints = computed(() => chartModel.value.measuredPointCount >= 2)
</script>

<template>
  <BaseCard class="p-4 md:p-6 space-y-3">
    <div class="space-y-1">
      <h3 :class="INSIGHTS_TITLE_CLASS">體重趨勢</h3>
      <p :class="[INSIGHTS_BODY_CLASS, 'text-center text-gray-400 dark:text-zinc-500']">
        粗線為趨勢，淡色點為每日實測，橘點為可能的水分波動
      </p>
    </div>
    <BaseEmptyState
      v-if="!hasEnoughPoints"
      icon="📉"
      title="資料點不足，暫時無法顯示體重趨勢"
      description="區間內至少需要 2 筆體重紀錄才能顯示走勢。"
    />
    <BaseChart
      aria-label="體重趨勢圖"
      v-else
      :key="`trend-${chartModel.categories.length}`"
      type="line"
      height="340"
      :categories="chartModel.categories"
      :series="chartModel.series"
      :options="chartModel.options"
    />
  </BaseCard>
</template>
