<script setup lang="ts">
import type { InsightsDailyPoint, InsightsMeta } from '../../types'
import { buildWeightChartModel } from '../../utils/insightsChartOptions'

const props = defineProps<{
  daily: InsightsDailyPoint[]
  meta: InsightsMeta
}>()

const themeStore = useThemeStore()

const chartModel = computed(() =>
  buildWeightChartModel(props.daily, props.meta, themeStore.isDark),
)
</script>

<template>
  <BaseCard class="p-4 md:p-6 space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="font-bold text-base">體重趨勢</h3>
      <span class="text-xs text-gray-400 dark:text-zinc-500">虛線為熱量推估體重</span>
    </div>
    <BaseChart
      type="line"
      height="280"
      :categories="chartModel.categories"
      :series="chartModel.series"
      :options="chartModel.options"
    />
  </BaseCard>
</template>
