<script setup lang="ts">
/** 購物籃營養對照：已吃（深）+ 購物籃（淺）佔當日目標的比例，超標轉紅並以文字標示 */
import type { BasketComparisonRow } from '../types'
import { formatCalories } from '../utils/nutrition'

defineProps<{
  rows: BasketComparisonRow[]
}>()

const formatValue = (row: BasketComparisonRow, value: number): string =>
  row.key === 'calories' ? formatCalories(value) : String(value)
</script>

<template>
  <section
    class="space-y-2.5 border-b border-gray-100 px-4 py-3 dark:border-zinc-800"
    aria-label="加入後與今日目標對照"
  >
    <div v-for="row in rows" :key="row.key" :data-test="`comparison-${row.key}`">
      <div class="flex items-baseline justify-between gap-2 text-xs">
        <span class="font-bold text-gray-600 dark:text-gray-300">{{ row.label }}</span>
        <span class="text-gray-500 dark:text-gray-400">
          {{ formatValue(row, row.projected) }} / {{ formatValue(row, row.target) }}
          {{ row.unit }}
          <span
            class="ml-1 font-bold"
            :class="
              row.isOver
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-600 dark:text-emerald-400'
            "
            :data-status="row.isOver ? 'over' : 'within'"
          >
            {{ row.gapText }}
          </span>
        </span>
      </div>
      <div class="mt-1 flex h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-zinc-800">
        <div
          class="h-full bg-indigo-500 transition-all duration-300"
          :style="{ width: `${row.consumedRatio * 100}%` }"
        ></div>
        <div
          class="h-full transition-all duration-300"
          :class="row.isOver ? 'bg-red-400' : 'bg-indigo-300 dark:bg-indigo-400/60'"
          :style="{ width: `${row.basketRatio * 100}%` }"
        ></div>
      </div>
    </div>
  </section>
</template>
