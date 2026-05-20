<script setup lang="ts">
import {
  INSIGHTS_LABEL_ACTUAL_MAINTENANCE,
  INSIGHTS_LABEL_BMR_FLOOR_REFERENCE,
  INSIGHTS_LABEL_FORMULA_MAINTENANCE_DAILY,
  INSIGHTS_LABEL_TDEE_CALIBRATION_TITLE,
} from '../../constants/insights-display-labels'
import {
  getInsightsTdeeCalibrationMessage,
  INSIGHTS_TDEE_CONFIDENCE_LABEL,
} from '../../constants/insights-tdee-calibration'
import {
  INSIGHTS_BODY_CLASS,
  INSIGHTS_LABEL_CLASS,
  INSIGHTS_METRIC_CLASS,
  INSIGHTS_MUTED_CLASS,
  INSIGHTS_TITLE_CLASS,
} from '../../constants/insights-typography'
import type { InsightsTdeeCalibration } from '../../types'

const props = defineProps<{
  calibration: InsightsTdeeCalibration
}>()

const noteMessage = computed(() =>
  getInsightsTdeeCalibrationMessage(props.calibration.calibration_note_code),
)

const fmtKcal = (val: number | null | undefined): string => {
  if (val === null || val === undefined) return '—'
  return `${Math.round(val).toLocaleString()} kcal`
}

const fmtDelta = (val: number | null | undefined): string => {
  if (val === null || val === undefined) return '—'
  const sign = val > 0 ? '+' : ''
  return `${sign}${Math.round(val)} kcal/日`
}
</script>

<template>
  <BaseCard class="space-y-4">
    <template #header>
      <div class="flex flex-wrap items-center justify-center gap-2 w-full relative">
        <h3 :class="INSIGHTS_TITLE_CLASS">{{ INSIGHTS_LABEL_TDEE_CALIBRATION_TITLE }}</h3>
        <span
          class="text-sm font-bold px-2 py-1 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 sm:absolute sm:right-0"
        >
          可信度：{{ INSIGHTS_TDEE_CONFIDENCE_LABEL[calibration.confidence] }}
        </span>
      </div>
    </template>

    <p
      :class="[INSIGHTS_BODY_CLASS, 'text-gray-600 dark:text-zinc-300 leading-relaxed text-center']"
    >
      {{ noteMessage }}
    </p>

    <div :class="['grid grid-cols-1 sm:grid-cols-3 gap-4 text-center', INSIGHTS_BODY_CLASS]">
      <div>
        <p :class="INSIGHTS_LABEL_CLASS">{{ INSIGHTS_LABEL_FORMULA_MAINTENANCE_DAILY }}</p>
        <p class="font-bold tabular-nums">{{ fmtKcal(calibration.formula_tdee_per_day) }}</p>
      </div>
      <div>
        <p :class="INSIGHTS_LABEL_CLASS">{{ INSIGHTS_LABEL_ACTUAL_MAINTENANCE }}</p>
        <p class="font-bold tabular-nums">{{ fmtKcal(calibration.actual_tdee_per_day) }}</p>
      </div>
      <div>
        <p :class="INSIGHTS_LABEL_CLASS">差異</p>
        <p class="font-bold tabular-nums">{{ fmtDelta(calibration.tdee_delta_per_day) }}</p>
      </div>
    </div>

    <div
      v-if="calibration.calibrated_target_kcal != null"
      class="border-t border-gray-200 dark:border-zinc-700 pt-4 text-center"
    >
      <p :class="INSIGHTS_LABEL_CLASS">建議每日目標</p>
      <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400 mt-1']">
        {{ fmtKcal(calibration.calibrated_target_kcal) }}
      </p>
      <p v-if="calibration.locf_bmr_kcal != null" :class="[INSIGHTS_MUTED_CLASS, 'mt-2']">
        {{ INSIGHTS_LABEL_BMR_FLOOR_REFERENCE }} {{ fmtKcal(calibration.locf_bmr_kcal) }}
      </p>
    </div>
  </BaseCard>
</template>
