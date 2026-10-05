<script setup lang="ts">
import {
  WEIGHT_TREND_LOW_CONFIDENCE,
  WEIGHT_TREND_PLATEAU_MESSAGE,
  WEIGHT_TREND_RATE_CLASS_LABELS,
  WEIGHT_TREND_REASSURANCE,
} from '../../constants/weightTrendLabels'
import {
  INSIGHTS_BODY_CLASS,
  INSIGHTS_LABEL_CLASS,
  INSIGHTS_METRIC_CLASS,
  INSIGHTS_MUTED_CLASS,
  INSIGHTS_TITLE_CLASS,
} from '../../constants/insightsTypography'
import type { WeightTrendCurrent, WeightTrendWeekly } from '../../types'

const props = defineProps<{
  current: WeightTrendCurrent
  /** 區間內最後一週（可能為 null：區間內沒有任何紀錄） */
  latestWeek: WeightTrendWeekly | null
}>()

const fmtKg = (val: number | null): string => (val === null ? '—' : `${val.toFixed(2)} kg`)

const fmtSignedKg = (val: number | null): string => {
  if (val === null) return '—'
  return `${val > 0 ? '+' : ''}${val.toFixed(2)} kg`
}

/** rate 為減重為正；用「每週 -0.50 kg」直覺呈現（減重顯示負號） */
const rateText = computed(() => {
  const rate = props.current.rate_28d_kg_per_week
  if (rate === null) return '—'
  return `${fmtSignedKg(rate === 0 ? 0 : -rate)} / 週`
})

const rateClassText = computed(() =>
  props.current.rate_class ? WEIGHT_TREND_RATE_CLASS_LABELS[props.current.rate_class] : null,
)
</script>

<template>
  <BaseCard class="space-y-4">
    <h3 :class="INSIGHTS_TITLE_CLASS">目前狀態</h3>

    <div :class="['grid grid-cols-1 sm:grid-cols-3 gap-4 text-center', INSIGHTS_BODY_CLASS]">
      <div>
        <p :class="[INSIGHTS_LABEL_CLASS, 'mb-1']">趨勢體重</p>
        <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
          {{ fmtKg(current.trend_weight) }}
        </p>
        <p :class="INSIGHTS_MUTED_CLASS">
          7 日平均
          {{ current.avg_7d === null ? WEIGHT_TREND_LOW_CONFIDENCE : fmtKg(current.avg_7d) }}
        </p>
      </div>

      <div>
        <p :class="[INSIGHTS_LABEL_CLASS, 'mb-1']">本週平均 vs 上週</p>
        <template v-if="latestWeek">
          <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
            {{ fmtSignedKg(latestWeek.change_kg) }}
          </p>
          <p :class="INSIGHTS_MUTED_CLASS">
            平均 {{ fmtKg(latestWeek.avg) }}
            <span v-if="latestWeek.low_confidence">（{{ WEIGHT_TREND_LOW_CONFIDENCE }}）</span>
          </p>
        </template>
        <p v-else :class="[INSIGHTS_METRIC_CLASS, 'text-gray-400']">—</p>
      </div>

      <div>
        <p :class="[INSIGHTS_LABEL_CLASS, 'mb-1']">近 28 天速度</p>
        <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
          {{ rateText }}
        </p>
        <p :class="INSIGHTS_MUTED_CLASS">
          {{ rateClassText ?? WEIGHT_TREND_LOW_CONFIDENCE }}
        </p>
      </div>
    </div>

    <p
      v-if="current.is_plateau"
      :class="[INSIGHTS_BODY_CLASS, 'text-center text-amber-700 dark:text-amber-400']"
    >
      {{ WEIGHT_TREND_PLATEAU_MESSAGE }}
    </p>
    <p :class="[INSIGHTS_MUTED_CLASS, 'text-center']">{{ WEIGHT_TREND_REASSURANCE }}</p>
  </BaseCard>
</template>
