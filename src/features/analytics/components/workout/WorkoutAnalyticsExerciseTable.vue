<script setup lang="ts">
import type { AnalyticsWorkoutSetDetail, SummaryPivotExercise } from '../../types'

const props = defineProps<{
  exercise: SummaryPivotExercise
}>()

interface ExerciseTableRow {
  date: string
  dateIndex: number
  metrics: Record<string, number | null>
}

const expandedDate = ref<string | null>(null)

const metricLabels = computed(() => props.exercise.rows.map((row) => row.metricLabel))

const columnCount = computed(() => 1 + metricLabels.value.length)

const tableRows = computed<ExerciseTableRow[]>(() => {
  return props.exercise.dates.map((date, dateIndex) => {
    const metrics: Record<string, number | null> = {}
    for (const row of props.exercise.rows) {
      metrics[row.metricLabel] = row.values[dateIndex] ?? null
    }
    return { date, dateIndex, metrics }
  })
})

const canExpandDate = (dateIndex: number): boolean => {
  return (props.exercise.dailyRecords[dateIndex]?.sets.length ?? 0) > 0
}

const getSetsForDate = (dateIndex: number): AnalyticsWorkoutSetDetail[] => {
  return props.exercise.dailyRecords[dateIndex]?.sets ?? []
}

const formatSetDisplay = (set: AnalyticsWorkoutSetDetail): string => {
  if (set.display_text) return set.display_text
  const weightStr = Number.isInteger(set.weight) ? String(set.weight) : String(set.weight)
  const rpeStr = set.rpe != null ? ` @RPE ${set.rpe}` : ''
  return `${weightStr}kg x ${set.reps}${rpeStr}`
}

const toggleExpandedDate = (date: string, dateIndex: number): void => {
  if (!canExpandDate(dateIndex)) return
  expandedDate.value = expandedDate.value === date ? null : date
}

const isDateExpanded = (date: string): boolean => expandedDate.value === date

watch(
  () => props.exercise.exerciseId,
  () => {
    expandedDate.value = null
  },
)
</script>

<template>
  <div v-if="exercise.dates.length === 0" class="text-sm text-gray-500 dark:text-zinc-400">
    此動作目前沒有可顯示資料。
  </div>
  <div v-else class="overflow-x-auto overscroll-x-contain -mx-4 px-4 md:-mx-6 md:px-6">
    <table class="min-w-full w-max text-sm">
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
        <template v-for="row in tableRows" :key="row.date">
          <tr class="border-b border-gray-100 dark:border-zinc-700/60">
            <td class="py-2 pr-4 font-bold text-gray-700 dark:text-zinc-300 whitespace-nowrap">
              <button
                v-if="canExpandDate(row.dateIndex)"
                type="button"
                class="inline-flex items-center gap-1.5 text-left hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                :aria-expanded="isDateExpanded(row.date)"
                :aria-controls="`set-detail-${row.date}`"
                @click="toggleExpandedDate(row.date, row.dateIndex)"
              >
                <el-icon
                  class="transition-transform duration-200 shrink-0"
                  :class="{ 'rotate-180': isDateExpanded(row.date) }"
                >
                  <i-ep-arrow-down />
                </el-icon>
                <span>{{ row.date }}</span>
              </button>
              <span v-else>{{ row.date }}</span>
            </td>
            <td
              v-for="label in metricLabels"
              :key="`${row.date}-${label}`"
              class="py-2 pr-4 whitespace-nowrap tabular-nums"
            >
              {{ row.metrics[label] ?? '-' }}
            </td>
          </tr>
          <tr
            v-if="isDateExpanded(row.date)"
            :id="`set-detail-${row.date}`"
            class="border-b border-gray-100 dark:border-zinc-700/60 bg-gray-50/80 dark:bg-zinc-900/50"
          >
            <td :colspan="columnCount" class="py-3 pr-4">
              <div class="flex flex-wrap gap-2">
                <span
                  v-for="set in getSetsForDate(row.dateIndex)"
                  :key="`${row.date}-${set.set_order}`"
                  class="rounded-lg bg-indigo-50 dark:bg-indigo-950/40 px-2 py-1 text-xs text-gray-700 dark:text-zinc-300"
                >
                  {{ formatSetDisplay(set) }}
                </span>
              </div>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>
