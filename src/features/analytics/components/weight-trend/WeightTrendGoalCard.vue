<script setup lang="ts">
import { WEIGHT_TREND_GOAL_REASON_LABELS } from '../../constants/weightTrendLabels'
import {
  INSIGHTS_BODY_CLASS,
  INSIGHTS_LABEL_CLASS,
  INSIGHTS_METRIC_CLASS,
  INSIGHTS_MUTED_CLASS,
  INSIGHTS_TITLE_CLASS,
} from '../../constants/insightsTypography'
import type { WeightTrendGoal } from '../../types'

const props = defineProps<{
  goal: WeightTrendGoal
}>()

const remainingText = computed(() => {
  const remaining = props.goal.remaining_kg
  if (remaining === null) return '—'
  if (remaining === 0) return '已達標'
  return `${remaining > 0 ? '尚須減' : '尚須增'} ${Math.abs(remaining).toFixed(2)} kg`
})
</script>

<template>
  <BaseCard class="space-y-4">
    <h3 :class="INSIGHTS_TITLE_CLASS">目標預估（依體重趨勢）</h3>

    <div :class="['grid grid-cols-1 sm:grid-cols-2 gap-4 text-center', INSIGHTS_BODY_CLASS]">
      <div>
        <p :class="[INSIGHTS_LABEL_CLASS, 'mb-1']">目標體重</p>
        <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
          {{ goal.target.toFixed(2) }} kg
        </p>
        <p :class="INSIGHTS_MUTED_CLASS">{{ remainingText }}</p>
      </div>
      <div>
        <p :class="[INSIGHTS_LABEL_CLASS, 'mb-1']">預估達標日</p>
        <p
          v-if="goal.eta_earliest && goal.eta_latest"
          :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400 !text-xl']"
        >
          {{ goal.eta_earliest }} ~ {{ goal.eta_latest }}
        </p>
        <p v-else :class="[INSIGHTS_BODY_CLASS, 'text-gray-500 dark:text-zinc-400']">
          {{ goal.reason ? WEIGHT_TREND_GOAL_REASON_LABELS[goal.reason] : '—' }}
        </p>
      </div>
    </div>

    <p :class="[INSIGHTS_MUTED_CLASS, 'text-center']">
      僅依體重變化速度（±20%）推算，與綜合分析的熱量赤字預估不同
    </p>
  </BaseCard>
</template>
