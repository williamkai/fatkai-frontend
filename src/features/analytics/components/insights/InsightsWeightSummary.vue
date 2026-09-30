<script setup lang="ts">
import {
  INSIGHTS_BODY_CLASS,
  INSIGHTS_LABEL_CLASS,
  INSIGHTS_METRIC_CLASS,
  INSIGHTS_MUTED_CLASS,
  INSIGHTS_TITLE_CLASS,
} from '../../constants/insightsTypography'
import type { InsightsWeightSummary } from '../../types'

const props = defineProps<{
  weight: InsightsWeightSummary
  effectiveEndDate: string
  /** reference.adjusted 優先；區間熱量差 ÷ 7700 */
  estimatedChangeKg: number | null
}>()

const fmtKg = (val: number): string => `${val > 0 ? '+' : ''}${val.toFixed(2)}`

/** 延伸區攝取未知時後端不給投影（null），畫面顯示破折號而不是編造「體重不變」 */
const fmtKgNullable = (val: number | null): string => (val === null ? '—' : `${fmtKg(val)} kg`)

const fmtKgOptional = (val: number | null): string => {
  if (val === null) return '—'
  return `${fmtKg(val)} kg`
}

const showProjectedEnd = computed(() => props.weight.last_body_date < props.effectiveEndDate)

const projectedEndText = computed(() => props.weight.projected_weight_kg?.toFixed(2) ?? null)
</script>

<template>
  <BaseCard class="h-full flex flex-col">
    <h3 class="shrink-0" :class="INSIGHTS_TITLE_CLASS">體重變化</h3>

    <div class="flex-1 flex flex-col justify-center min-h-0 space-y-4">
      <div class="grid grid-cols-2 gap-4 text-center">
        <div>
          <p :class="[INSIGHTS_LABEL_CLASS, 'mb-1']">起始實測</p>
          <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
            {{ weight.start_weight_kg.toFixed(2) }} kg
          </p>
          <p :class="[INSIGHTS_MUTED_CLASS, 'tabular-nums']">
            {{ weight.first_body_date }}
          </p>
        </div>
        <div>
          <p :class="[INSIGHTS_LABEL_CLASS, 'mb-1']">最後實測</p>
          <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
            {{ weight.last_measured_weight_kg.toFixed(2) }} kg
          </p>
          <p :class="[INSIGHTS_MUTED_CLASS, 'tabular-nums']">
            {{ weight.last_body_date }}
          </p>
        </div>
      </div>

      <div
        :class="[
          'grid grid-cols-1 sm:grid-cols-3 gap-3 text-center border-t border-gray-100 dark:border-zinc-800 pt-4',
          INSIGHTS_BODY_CLASS,
        ]"
      >
        <div>
          <p :class="INSIGHTS_LABEL_CLASS">實測變化</p>
          <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
            {{ fmtKg(weight.measured_change_kg) }} kg
          </p>
        </div>
        <div>
          <p :class="INSIGHTS_LABEL_CLASS">推估變化</p>
          <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
            {{ fmtKgNullable(weight.projected_change_kg) }}
          </p>
        </div>
        <div>
          <p :class="INSIGHTS_LABEL_CLASS">理論變化</p>
          <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
            {{ fmtKgOptional(estimatedChangeKg) }}
          </p>
        </div>
      </div>

      <div
        v-if="showProjectedEnd"
        class="text-center border-t border-gray-100 dark:border-zinc-800 pt-4"
      >
        <p :class="[INSIGHTS_LABEL_CLASS, 'mb-1']">區間末推估</p>
        <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
          {{ projectedEndText === null ? '—' : `${projectedEndText} kg` }}
        </p>
        <p :class="[INSIGHTS_MUTED_CLASS, 'tabular-nums']">
          {{
            projectedEndText === null
              ? '最後實測後的攝取資料不足，無法推估體重'
              : `${effectiveEndDate} · 最後實測後依熱量推算`
          }}
        </p>
      </div>
    </div>

    <p :class="[INSIGHTS_MUTED_CLASS, 'shrink-0 text-center pt-2']">
      理論：區間熱量差 ÷ 7700 · 推估：含最後實測後延續日
    </p>
  </BaseCard>
</template>
