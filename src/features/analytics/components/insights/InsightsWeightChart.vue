<script setup lang="ts">
import type { InsightsDailyPoint, InsightsGoalProgress, InsightsMeta } from '../../types'
import { buildWeightChartModel, hasGoalEtaEstimate } from '../../utils/insightsChartOptions'

const props = defineProps<{
  daily: InsightsDailyPoint[]
  meta: InsightsMeta
  goalProgress?: InsightsGoalProgress | null
}>()

const themeStore = useThemeStore()

const chartModel = computed(() =>
  buildWeightChartModel(props.daily, props.meta, themeStore.isDark, props.goalProgress),
)

const hasEnoughPoints = computed(() => chartModel.value.finitePointCount >= 2)

const showEtaHint = computed(
  () =>
    props.goalProgress != null &&
    props.goalProgress.goal_status === 'in_progress' &&
    !hasGoalEtaEstimate(props.goalProgress),
)
</script>

<template>
  <BaseCard class="p-4 md:p-6 space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="font-bold text-base">體重趨勢</h3>
      <span class="text-xs text-gray-400 dark:text-zinc-500">
        虛線：熱量推估；紫線：目標體重；直線：預估達標日
      </span>
    </div>
    <p
      v-if="showEtaHint"
      class="text-xs text-center text-amber-700 dark:text-amber-400"
    >
      目前趨勢無法估算達標日（速率為 0 或方向與目標不符）
    </p>
    <BaseEmptyState
      v-if="!hasEnoughPoints"
      icon="📉"
      title="資料點不足，暫時無法顯示體重趨勢"
      description="至少需要 2 個有效體重或推估資料點才能顯示走勢。"
    />
    <BaseChart
      v-else
      type="line"
      height="280"
      :categories="chartModel.categories"
      :series="chartModel.series"
      :options="chartModel.options"
    />
  </BaseCard>
</template>
