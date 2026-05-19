<script setup lang="ts">
import {
  getInsightsTdeeCalibrationMessage,
  INSIGHTS_TDEE_CONFIDENCE_LABEL,
} from '../../constants/insights-tdee-calibration'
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
        <h3 class="font-bold text-lg text-center">TDEE 校正</h3>
        <span
          class="text-xs font-bold px-2 py-1 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 sm:absolute sm:right-0"
        >
          可信度：{{ INSIGHTS_TDEE_CONFIDENCE_LABEL[calibration.confidence] }}
        </span>
      </div>
    </template>

    <p class="text-sm text-gray-600 dark:text-zinc-300 leading-relaxed text-center">
      {{ noteMessage }}
    </p>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center text-sm">
      <div>
        <p class="text-gray-500 dark:text-zinc-400">公式 TDEE（日均）</p>
        <p class="font-bold tabular-nums">{{ fmtKcal(calibration.formula_tdee_per_day) }}</p>
      </div>
      <div>
        <p class="text-gray-500 dark:text-zinc-400">反推實際 TDEE</p>
        <p class="font-bold tabular-nums">{{ fmtKcal(calibration.actual_tdee_per_day) }}</p>
      </div>
      <div>
        <p class="text-gray-500 dark:text-zinc-400">差異</p>
        <p class="font-bold tabular-nums">{{ fmtDelta(calibration.tdee_delta_per_day) }}</p>
      </div>
    </div>

    <div
      v-if="calibration.calibrated_target_kcal != null"
      class="border-t border-gray-200 dark:border-zinc-700 pt-4 text-center"
    >
      <p class="text-gray-500 dark:text-zinc-400 text-sm">建議每日目標</p>
      <p class="text-2xl md:text-3xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums mt-1">
        {{ fmtKcal(calibration.calibrated_target_kcal) }}
      </p>
      <p v-if="calibration.locf_bmr_kcal != null" class="text-xs text-gray-400 dark:text-zinc-500 mt-2">
        BMR 下限參考 {{ fmtKcal(calibration.locf_bmr_kcal) }}
      </p>
    </div>
  </BaseCard>
</template>
