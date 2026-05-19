<script setup lang="ts">
import type { InsightsWeightSummary } from '../../types'

const props = defineProps<{
  weight: InsightsWeightSummary
  effectiveEndDate: string
}>()

const fmtKg = (val: number): string => `${val > 0 ? '+' : ''}${val.toFixed(2)}`

const showProjectedEnd = computed(
  () => props.weight.last_body_date < props.effectiveEndDate,
)
</script>

<template>
  <BaseCard class="h-full flex flex-col">
    <h3 class="shrink-0 font-bold text-base text-center">體重變化</h3>

    <div class="flex-1 flex flex-col justify-center min-h-0 space-y-4">
      <div class="grid grid-cols-2 gap-4 text-center">
        <div>
          <p class="text-xs text-gray-500 dark:text-zinc-400 mb-1">起始實測</p>
          <p class="text-2xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
            {{ weight.start_weight_kg.toFixed(2) }} kg
          </p>
          <p class="text-xs text-gray-400 dark:text-zinc-500 tabular-nums">
            {{ weight.first_body_date }}
          </p>
        </div>
        <div>
          <p class="text-xs text-gray-500 dark:text-zinc-400 mb-1">最後實測</p>
          <p class="text-2xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
            {{ weight.last_measured_weight_kg.toFixed(2) }} kg
          </p>
          <p class="text-xs text-gray-400 dark:text-zinc-500 tabular-nums">
            {{ weight.last_body_date }}
          </p>
        </div>
      </div>

      <div
        class="grid grid-cols-2 gap-3 text-center text-sm border-t border-gray-100 dark:border-zinc-800 pt-4"
      >
        <div>
          <p class="text-gray-500 dark:text-zinc-400">實測變化</p>
          <p class="text-xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
            {{ fmtKg(weight.measured_change_kg) }} kg
          </p>
        </div>
        <div>
          <p class="text-gray-500 dark:text-zinc-400">推估變化</p>
          <p class="text-xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
            {{ fmtKg(weight.projected_change_kg) }} kg
          </p>
        </div>
      </div>

      <div
        v-if="showProjectedEnd"
        class="text-center border-t border-gray-100 dark:border-zinc-800 pt-4"
      >
        <p class="text-xs text-gray-500 dark:text-zinc-400 mb-1">區間末推估</p>
        <p class="text-2xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
          {{ weight.projected_weight_kg.toFixed(2) }} kg
        </p>
        <p class="text-xs text-gray-400 dark:text-zinc-500 tabular-nums">
          {{ effectiveEndDate }} · 最後實測後依熱量推算
        </p>
      </div>
    </div>

    <p class="shrink-0 text-xs text-center text-gray-400 dark:text-zinc-500 pt-2">
      推估依維持熱量累積差換算（7700 kcal/kg）
    </p>
  </BaseCard>
</template>
