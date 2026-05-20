<script setup lang="ts">
import {
  INSIGHTS_LABEL_ETA_FROM_ENERGY,
  INSIGHTS_LABEL_ETA_FROM_WEIGHT,
} from '../../constants/insights-display-labels'
import {
  INSIGHTS_BODY_CLASS,
  INSIGHTS_LABEL_CLASS,
  INSIGHTS_METRIC_CLASS,
  INSIGHTS_MUTED_CLASS,
  INSIGHTS_TITLE_CLASS,
} from '../../constants/insights-typography'
import type { InsightsGoalProgress } from '../../types'

const props = defineProps<{
  goalProgress: InsightsGoalProgress
}>()

const fmtKg = (val: number): string => `${val.toFixed(2)} kg`

const isReached = computed(() => props.goalProgress.goal_status === 'reached')

const fmtWeeks = (val: number | null, reached: boolean): string => {
  if (reached) return '已達成'
  if (val === null) return '—'
  return `${val.toFixed(1)} 週`
}

const progressPercent = (ratio: number | null): string => {
  if (ratio === null) return '—'
  return `${Math.round(ratio * 100)}%`
}
</script>

<template>
  <BaseCard class="space-y-4">
    <template #header>
      <h3 :class="INSIGHTS_TITLE_CLASS">目標體重進度</h3>
    </template>

    <p :class="[INSIGHTS_LABEL_CLASS, 'text-center']">
      目標 {{ goalProgress.target_weight_kg }} kg ·
      {{
        goalProgress.goal_status === 'reached'
          ? '已達標'
          : `尚差 ${fmtKg(goalProgress.remaining_kg)}`
      }}
    </p>

    <div :class="['grid grid-cols-2 sm:grid-cols-4 gap-3 text-center', INSIGHTS_BODY_CLASS]">
      <div>
        <p :class="INSIGHTS_LABEL_CLASS">進度</p>
        <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
          {{ progressPercent(goalProgress.progress_ratio) }}
        </p>
      </div>
      <div>
        <p :class="INSIGHTS_LABEL_CLASS">推估體重</p>
        <p class="text-xl font-bold tabular-nums">{{ goalProgress.projected_weight_kg }} kg</p>
      </div>
      <div>
        <p :class="INSIGHTS_LABEL_CLASS">{{ INSIGHTS_LABEL_ETA_FROM_WEIGHT }}</p>
        <p class="font-semibold">
          {{ fmtWeeks(goalProgress.eta_weeks_from_weight, isReached) }}
        </p>
        <p v-if="!isReached && goalProgress.eta_date_from_weight" :class="INSIGHTS_MUTED_CLASS">
          {{ goalProgress.eta_date_from_weight }}
        </p>
      </div>
      <div>
        <p :class="INSIGHTS_LABEL_CLASS">{{ INSIGHTS_LABEL_ETA_FROM_ENERGY }}</p>
        <p class="font-semibold">
          {{ fmtWeeks(goalProgress.eta_weeks_from_energy, isReached) }}
        </p>
        <p v-if="!isReached && goalProgress.eta_date_from_energy" :class="INSIGHTS_MUTED_CLASS">
          {{ goalProgress.eta_date_from_energy }}
        </p>
      </div>
    </div>
  </BaseCard>
</template>
