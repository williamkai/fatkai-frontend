<script setup lang="ts">
import type { InsightsWeightSummary } from '../../types'

defineProps<{
  weight: InsightsWeightSummary
}>()

const fmtKg = (val: number): string => `${val > 0 ? '+' : ''}${val.toFixed(2)}`
</script>

<template>
  <BaseCard class="space-y-3 h-full">
    <h3 class="font-bold text-base text-center">體重變化</h3>
    <p class="text-xs text-center text-gray-500 dark:text-zinc-400">
      {{ weight.first_body_date }} ~ {{ weight.last_body_date }}（實測）
    </p>
    <p class="text-xs text-center text-gray-400 dark:text-zinc-500">
      推估依維持熱量累積差換算（7700 kcal/kg）
    </p>
    <div class="grid grid-cols-2 gap-3 text-center text-sm">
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
      <div>
        <p class="text-gray-500 dark:text-zinc-400">目前推估</p>
        <p class="text-lg font-bold tabular-nums">{{ weight.projected_weight_kg }} kg</p>
      </div>
      <div>
        <p class="text-gray-500 dark:text-zinc-400">最後實測</p>
        <p class="text-lg font-bold tabular-nums">{{ weight.last_measured_weight_kg }} kg</p>
      </div>
    </div>
  </BaseCard>
</template>
