<script setup lang="ts">
import {
  INSIGHTS_LABEL_BMR_FLOOR,
  INSIGHTS_LABEL_MAINTENANCE_KCAL,
} from '../../constants/insights-display-labels'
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
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="font-bold text-base">熱量趨勢</h3>
    </div>
    <el-alert
      v-if="goalReached"
      type="success"
      :closable="false"
      show-icon
      title="已達目標體重"
      description="請以維持熱量（不變重）為主追蹤；減脂計畫目標線已隱藏。"
    />
    <ul class="text-xs text-gray-400 dark:text-zinc-500 space-y-0.5 list-disc list-inside">
      <li>灰底區間為補值或缺飲食紀錄日</li>
      <li v-if="goalReached">
        實線：攝取；虛線：{{ INSIGHTS_LABEL_MAINTENANCE_KCAL }}、{{ INSIGHTS_LABEL_BMR_FLOOR }}
      </li>
      <li v-else>
        實線：攝取；虛線：計畫目標、{{ INSIGHTS_LABEL_MAINTENANCE_KCAL }}、{{
          INSIGHTS_LABEL_BMR_FLOOR
        }}
      </li>
      <li v-if="showMaintenanceBand">長期低於基礎代謝不建議</li>
    </ul>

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
      v-else
      :key="`energy-${chartModel.categories.length}-${canShow}-${goalReached}`"
      type="line"
      height="300"
      :categories="chartModel.categories"
      :series="chartModel.series"
      :options="chartModel.options"
    />
  </BaseCard>
</template>
