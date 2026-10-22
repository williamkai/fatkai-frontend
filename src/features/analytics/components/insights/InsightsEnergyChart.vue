<script setup lang="ts">
import { INSIGHTS_BODY_CLASS, INSIGHTS_TITLE_CLASS } from '../../constants/insightsTypography'
import type { InsightsDailyPoint, InsightsGoalProgress, InsightsTdeeConfidence } from '../../types'
import type { DietGapRange } from '../../utils/dietGapsFromDaily'
import { buildEnergyChartModel, hasMaintenanceBand } from '../../utils/insightsChartOptions'

const props = defineProps<{
  daily: InsightsDailyPoint[]
  dietGapRanges: DietGapRange[]
  tdeeConfidence: InsightsTdeeConfidence | null
  goalProgress?: InsightsGoalProgress | null
  /** 後端 meta.can_compute_energy 且具 energy.adjusted */
  canShow: boolean
}>()

const themeStore = useThemeStore()

const goalReached = computed(() => props.goalProgress?.goal_status === 'reached')

const chartModel = computed(() =>
  buildEnergyChartModel(
    props.daily,
    props.dietGapRanges,
    props.tdeeConfidence,
    themeStore.isDark,
    props.goalProgress,
  ),
)

const hasEnoughPoints = computed(() => chartModel.value.finitePointCount >= 2)
const showMaintenanceBand = computed(() => hasMaintenanceBand(props.daily))
</script>

<template>
  <BaseCard class="p-4 md:p-6 space-y-3">
    <h3 :class="INSIGHTS_TITLE_CLASS">熱量趨勢</h3>
    <el-alert
      v-if="goalReached"
      type="success"
      :closable="false"
      show-icon
      title="已達目標體重"
      description="請以維持熱量（不變重）為主追蹤；減脂計畫目標線已隱藏。"
    />
    <ul
      :class="[
        'list-none space-y-0.5 text-center text-gray-400 dark:text-zinc-500',
        INSIGHTS_BODY_CLASS,
      ]"
    >
      <li>灰底區間為補值或缺飲食紀錄日</li>
      <li v-if="showMaintenanceBand">長期低於基礎代謝不建議</li>
    </ul>

    <InsightsEnergyChartLegend v-if="canShow && hasEnoughPoints" :items="chartModel.legendItems" />

    <BaseEmptyState
      v-if="!canShow"
      icon="🔥"
      title="無法繪製熱量趨勢"
      description="區間內需每日皆有目標熱量（體態 LOCF）。請補齊體態紀錄後再查詢。"
    />
    <BaseEmptyState
      v-else-if="!hasEnoughPoints"
      icon="📉"
      title="資料點不足，暫時無法顯示趨勢圖"
      description="至少需要 2 個有效熱量資料點才能顯示走勢。"
    />
    <BaseChart
      aria-label="熱量趨勢圖"
      v-else
      :key="`energy-${chartModel.categories.length}-${dietGapRanges.length}-${canShow}-${goalReached}`"
      type="line"
      height="360"
      :categories="chartModel.categories"
      :series="chartModel.series"
      :options="chartModel.options"
    />
  </BaseCard>
</template>
