<script setup lang="ts">
import type { SummaryPivotExercise } from '../types'

const props = defineProps<{
  exercise: SummaryPivotExercise
}>()

interface ExerciseTableRow {
  date: string
  metrics: Record<string, number | null>
}

const metricLabels = computed(() => props.exercise.rows.map((row) => row.metricLabel))

const tableRows = computed<ExerciseTableRow[]>(() => {
  return props.exercise.dates.map((date, dateIndex) => {
    const metrics: Record<string, number | null> = {}
    for (const row of props.exercise.rows) {
      metrics[row.metricLabel] = row.values[dateIndex] ?? null
    }
    return { date, metrics }
  })
})
</script>

<template>
  <div v-if="exercise.dates.length === 0" class="text-sm text-gray-500 dark:text-zinc-400">
    此動作目前沒有可顯示資料。
  </div>
  <table v-else class="w-full text-sm">
    <thead>
      <tr class="border-b border-gray-200 dark:border-zinc-700">
        <th class="text-left font-bold py-2 pr-4">日期</th>
        <th
          v-for="label in metricLabels"
          :key="label"
          class="text-left font-bold py-2 pr-4 whitespace-nowrap"
        >
          {{ label }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="row in tableRows"
        :key="row.date"
        class="border-b border-gray-100 dark:border-zinc-700/60"
      >
        <td class="py-2 pr-4 font-bold text-gray-700 dark:text-zinc-300 whitespace-nowrap">
          {{ row.date }}
        </td>
        <td
          v-for="label in metricLabels"
          :key="`${row.date}-${label}`"
          class="py-2 pr-4 whitespace-nowrap tabular-nums"
        >
          {{ row.metrics[label] ?? '-' }}
        </td>
      </tr>
    </tbody>
  </table>
</template>
