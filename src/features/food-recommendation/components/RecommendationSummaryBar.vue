<script setup lang="ts">
import { RANGE_NUTRIENTS } from '../constants'
import type { NutrientStatus, SelectionSummary } from '../types'
import { formatAmount } from '../utils/format'

defineProps<{
  summary: SelectionSummary
}>()

/** 狀態色沿用 tokens.css 的語意狀態色；文字一律同時顯示，不只靠顏色 */
const STATUS_COLOR: Record<NutrientStatus, string> = {
  below: 'var(--status-warning)',
  within: 'var(--status-success)',
  above: 'var(--status-danger)',
  unset: 'var(--status-muted)',
}
</script>

<template>
  <div
    class="sticky bottom-0 z-10 rounded-2xl border border-slate-200 dark:border-zinc-700 bg-white/95 dark:bg-zinc-900/95 p-3 shadow-lg backdrop-blur"
    role="region"
    aria-label="Selection 摘要"
  >
    <dl class="grid grid-cols-2 gap-2 text-center text-xs md:grid-cols-4">
      <div v-for="{ key, label, unit } in RANGE_NUTRIENTS" :key="key">
        <dt class="text-slate-500 dark:text-gray-400">{{ label }}</dt>
        <dd class="text-base font-bold text-slate-800 dark:text-gray-100">
          {{ formatAmount(summary.nutrients[key].total) }} {{ unit }}
        </dd>
        <dd
          v-if="summary.nutrients[key].gapText"
          class="font-bold"
          :data-status="summary.nutrients[key].status"
          :style="{ color: STATUS_COLOR[summary.nutrients[key].status] }"
        >
          {{ summary.nutrients[key].gapText }}
        </dd>
      </div>
    </dl>
  </div>
</template>
