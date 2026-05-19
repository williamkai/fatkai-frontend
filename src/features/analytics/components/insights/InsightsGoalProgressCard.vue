<script setup lang="ts">
import {
  INSIGHTS_LABEL_ETA_FROM_ENERGY,
  INSIGHTS_LABEL_ETA_FROM_WEIGHT,
} from '../../constants/insights-display-labels'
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
      <h3 class="font-bold text-lg">目標體重進度</h3>
    </template>

    <p class="text-sm text-center text-gray-500 dark:text-zinc-400">
      目標 {{ goalProgress.target_weight_kg }} kg ·
      {{
        goalProgress.goal_status === 'reached'
          ? '已達標'
          : `尚差 ${fmtKg(goalProgress.remaining_kg)}`
      }}
    </p>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-sm">
      <div>
        <p class="text-gray-500 dark:text-zinc-400">進度</p>
        <p class="text-xl font-black text-indigo-600 dark:text-indigo-400">
          {{ progressPercent(goalProgress.progress_ratio) }}
        </p>
      </div>
      <div>
        <p class="text-gray-500 dark:text-zinc-400">推估體重</p>
        <p class="text-lg font-bold tabular-nums">{{ goalProgress.projected_weight_kg }} kg</p>
      </div>
      <div>
        <p class="text-gray-500 dark:text-zinc-400">{{ INSIGHTS_LABEL_ETA_FROM_WEIGHT }}</p>
        <p class="text-sm font-semibold">
          {{ fmtWeeks(goalProgress.eta_weeks_from_weight, isReached) }}
        </p>
        <p
          v-if="!isReached && goalProgress.eta_date_from_weight"
          class="text-xs text-gray-400"
        >
          {{ goalProgress.eta_date_from_weight }}
        </p>
      </div>
      <div>
        <p class="text-gray-500 dark:text-zinc-400">{{ INSIGHTS_LABEL_ETA_FROM_ENERGY }}</p>
        <p class="text-sm font-semibold">
          {{ fmtWeeks(goalProgress.eta_weeks_from_energy, isReached) }}
        </p>
        <p
          v-if="!isReached && goalProgress.eta_date_from_energy"
          class="text-xs text-gray-400"
        >
          {{ goalProgress.eta_date_from_energy }}
        </p>
      </div>
    </div>
  </BaseCard>
</template>
