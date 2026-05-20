<script setup lang="ts">
import {
  INSIGHTS_BODY_CLASS,
  INSIGHTS_LABEL_CLASS,
  INSIGHTS_METRIC_CLASS,
  INSIGHTS_MUTED_CLASS,
  INSIGHTS_TITLE_CLASS,
} from '../../constants/insights-typography'
import type { InsightsReference, InsightsWeightSummary } from '../../types'

const props = defineProps<{
  reference: InsightsReference
  weight: InsightsWeightSummary | null
}>()

const track = computed(() => props.reference.adjusted ?? props.reference.recorded)

const fmtKg = (val: number | null | undefined): string => {
  if (val === null || val === undefined) return '—'
  return `${val > 0 ? '+' : ''}${val.toFixed(2)}`
}
</script>

<template>
  <BaseCard v-if="track" class="h-full flex flex-col">
    <h3 class="shrink-0" :class="INSIGHTS_TITLE_CLASS">熱量換算體重</h3>

    <div class="flex-1 flex flex-col justify-center min-h-0 space-y-3">
      <p :class="[INSIGHTS_LABEL_CLASS, 'text-center']">依維持熱量累積差 ÷ 7700 kcal/kg</p>
      <div :class="['grid grid-cols-2 gap-3 text-center', INSIGHTS_BODY_CLASS]">
        <div>
          <p :class="INSIGHTS_LABEL_CLASS">理論變化</p>
          <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
            {{ fmtKg(track.estimated_change_kg) }} kg
          </p>
        </div>
        <div v-if="weight">
          <p :class="INSIGHTS_LABEL_CLASS">與推估差距</p>
          <p :class="[INSIGHTS_METRIC_CLASS, 'text-gray-800 dark:text-zinc-100']">
            {{ fmtKg(track.delta_kg) }} kg
          </p>
          <p :class="INSIGHTS_MUTED_CLASS">推估 − 理論</p>
        </div>
      </div>
    </div>
  </BaseCard>
</template>
