<script setup lang="ts">
import {
  INSIGHTS_LABEL_ACTUAL_RECORDED_INTAKE,
  INSIGHTS_LABEL_BMR_REFERENCE,
  INSIGHTS_LABEL_CUMULATIVE,
  INSIGHTS_LABEL_CUMULATIVE_VS_MAINTENANCE,
  INSIGHTS_LABEL_DAILY_VS_MAINTENANCE,
  INSIGHTS_LABEL_MAINTENANCE_BODY_KCAL,
  INSIGHTS_LABEL_PLAN_INTAKE,
} from '../../constants/insights-display-labels'
import {
  INSIGHTS_BODY_CLASS,
  INSIGHTS_LABEL_CLASS,
  INSIGHTS_METRIC_CLASS,
  INSIGHTS_MUTED_CLASS,
  INSIGHTS_TITLE_CLASS,
} from '../../constants/insights-typography'
import type { InsightsEnergySummary, InsightsEnergyTrack } from '../../types'

const props = defineProps<{
  energy: InsightsEnergySummary
  /** 區間末 LOCF BMR，供參考列顯示 */
  locfBmrKcal?: number | null
}>()

const track = computed(() => props.energy.adjusted ?? props.energy.recorded)

const fmt = (val: number | null | undefined): string => {
  if (val === null || val === undefined) return '—'
  return Math.round(val).toLocaleString()
}

const fmtSigned = (val: number | null | undefined): string => {
  if (val === null || val === undefined) return '—'
  const rounded = Math.round(val)
  const sign = rounded > 0 ? '+' : ''
  return `${sign}${rounded.toLocaleString()}`
}

const balanceClass = (val: number): string =>
  val < 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'

function avgPerDay(total: number, days: number): number | null {
  if (days <= 0) return null
  return total / days
}

/** 計畫累積相對維持體重熱量的差額 */
const planVsMaintenance = (t: InsightsEnergyTrack): number =>
  t.total_target_kcal - t.total_maintenance_kcal

const maintenanceDailyKcal = computed(() => {
  const t = track.value
  if (!t) return null
  return avgPerDay(t.total_maintenance_kcal, t.days_included)
})

const consumedDailyKcal = computed(() => {
  const t = track.value
  if (!t) return null
  return avgPerDay(t.total_consumed_kcal, t.days_included)
})

const planDailyKcal = computed(() => {
  const t = track.value
  if (!t) return null
  return avgPerDay(t.total_target_kcal, t.days_included)
})

const planCumulativeVsMaintenance = computed(() =>
  track.value ? planVsMaintenance(track.value) : null,
)

const planDailyVsMaintenance = computed(() => {
  const t = track.value
  if (!t || t.days_included === 0) return null
  return planVsMaintenance(t) / t.days_included
})
</script>

<template>
  <BaseCard v-if="track" class="h-full flex flex-col">
    <h3 class="shrink-0" :class="INSIGHTS_TITLE_CLASS">熱量平衡（含補值）</h3>

    <div class="flex-1 flex flex-col justify-center min-h-0 space-y-4">
      <div class="text-center">
        <p :class="INSIGHTS_LABEL_CLASS">
          {{ INSIGHTS_LABEL_MAINTENANCE_BODY_KCAL }}
        </p>
        <p
          v-if="maintenanceDailyKcal !== null"
          :class="[INSIGHTS_METRIC_CLASS, 'text-amber-600 dark:text-amber-400 mt-1']"
        >
          {{ fmt(maintenanceDailyKcal) }} kcal/日
        </p>
        <p
          :class="[
            INSIGHTS_BODY_CLASS,
            'tabular-nums text-amber-600/90 dark:text-amber-400/90 mt-0.5',
          ]"
        >
          {{ INSIGHTS_LABEL_CUMULATIVE }} {{ fmt(track.total_maintenance_kcal) }} kcal
        </p>
        <p :class="[INSIGHTS_MUTED_CLASS, 'mt-0.5']">納入 {{ track.days_included }} 日</p>
      </div>

      <div
        :class="[
          'grid grid-cols-2 gap-3 text-center border-t border-gray-100 dark:border-zinc-800 pt-4',
          INSIGHTS_BODY_CLASS,
        ]"
      >
        <div class="min-w-0 px-0.5">
          <p :class="INSIGHTS_LABEL_CLASS">
            {{ INSIGHTS_LABEL_ACTUAL_RECORDED_INTAKE }}
          </p>
          <p
            v-if="consumedDailyKcal !== null"
            class="text-xl font-black tabular-nums text-indigo-600 dark:text-indigo-400 mt-1"
          >
            {{ fmt(consumedDailyKcal) }} kcal/日
          </p>
          <p
            :class="[
              INSIGHTS_BODY_CLASS,
              'tabular-nums text-indigo-600/90 dark:text-indigo-400/90 mt-0.5',
            ]"
          >
            {{ INSIGHTS_LABEL_CUMULATIVE }} {{ fmt(track.total_consumed_kcal) }} kcal
          </p>
          <div class="mt-2 space-y-1">
            <div class="space-y-0.5">
              <p :class="[INSIGHTS_LABEL_CLASS, 'leading-snug']">
                {{ INSIGHTS_LABEL_CUMULATIVE_VS_MAINTENANCE }}
              </p>
              <p
                class="text-sm font-semibold tabular-nums"
                :class="balanceClass(track.total_balance_vs_maintenance_kcal)"
              >
                {{ fmtSigned(track.total_balance_vs_maintenance_kcal) }} kcal
              </p>
            </div>
            <div class="space-y-0.5">
              <p :class="[INSIGHTS_LABEL_CLASS, 'leading-snug']">
                {{ INSIGHTS_LABEL_DAILY_VS_MAINTENANCE }}
              </p>
              <p
                class="text-sm font-semibold tabular-nums"
                :class="balanceClass(track.avg_balance_vs_maintenance_per_day)"
              >
                {{ fmtSigned(track.avg_balance_vs_maintenance_per_day) }} kcal/日
              </p>
            </div>
          </div>
        </div>
        <div class="min-w-0 px-0.5">
          <p :class="INSIGHTS_LABEL_CLASS">{{ INSIGHTS_LABEL_PLAN_INTAKE }}</p>
          <p
            v-if="planDailyKcal !== null"
            class="text-xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 mt-1"
          >
            {{ fmt(planDailyKcal) }} kcal/日
          </p>
          <p
            :class="[
              INSIGHTS_BODY_CLASS,
              'tabular-nums text-emerald-600/90 dark:text-emerald-400/90 mt-0.5',
            ]"
          >
            {{ INSIGHTS_LABEL_CUMULATIVE }} {{ fmt(track.total_target_kcal) }} kcal
          </p>
          <div v-if="planCumulativeVsMaintenance !== null" class="mt-2 space-y-1">
            <div class="space-y-0.5">
              <p :class="[INSIGHTS_LABEL_CLASS, 'leading-snug']">
                {{ INSIGHTS_LABEL_CUMULATIVE_VS_MAINTENANCE }}
              </p>
              <p
                class="text-sm font-semibold tabular-nums"
                :class="balanceClass(planCumulativeVsMaintenance)"
              >
                {{ fmtSigned(planCumulativeVsMaintenance) }} kcal
              </p>
            </div>
            <div v-if="planDailyVsMaintenance !== null" class="space-y-0.5">
              <p :class="[INSIGHTS_LABEL_CLASS, 'leading-snug']">
                {{ INSIGHTS_LABEL_DAILY_VS_MAINTENANCE }}
              </p>
              <p
                class="text-sm font-semibold tabular-nums"
                :class="balanceClass(planDailyVsMaintenance)"
              >
                {{ fmtSigned(planDailyVsMaintenance) }} kcal/日
              </p>
            </div>
          </div>
        </div>
      </div>

      <p
        v-if="locfBmrKcal != null"
        :class="[
          INSIGHTS_LABEL_CLASS,
          'text-center border-t border-gray-100 dark:border-zinc-800 pt-3',
        ]"
      >
        {{ INSIGHTS_LABEL_BMR_REFERENCE }}：約 {{ fmt(locfBmrKcal) }} kcal/日（區間末快照）
      </p>
    </div>

    <p :class="[INSIGHTS_MUTED_CLASS, 'shrink-0 text-center pt-2']">
      以維持體重熱量為基準；實際紀錄／計畫攝取為對照；體重推估看實際日差額 · 正為盈餘、負為赤字
    </p>
  </BaseCard>
</template>
