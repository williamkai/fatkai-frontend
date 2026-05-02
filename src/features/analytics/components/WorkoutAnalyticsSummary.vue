<script setup lang="ts">
import type { SummaryExerciseButtonItem } from '../types'

defineProps<{
  summary: { totalParts: number; totalExercises: number; totalRecords: number }
  hasDashboardData: boolean
  summaryExerciseButtons: SummaryExerciseButtonItem[]
}>()

const selectedSummaryKey = defineModel<string>('selectedSummaryKey', { required: true })
</script>

<template>
  <div>
    <BaseCard class="space-y-4">
      <h3 class="font-bold text-lg text-center">健身分析總覽</h3>
      <div class="grid grid-cols-3 gap-2 sm:gap-6">
        <div class="min-w-0 text-center">
          <p class="text-[11px] leading-snug sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">
            訓練部位數
          </p>
          <p class="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
            {{ summary.totalParts }}
          </p>
        </div>
        <div
          class="min-w-0 text-center border-x border-gray-100 dark:border-zinc-700 px-1 sm:px-2"
        >
          <p class="text-[11px] leading-snug sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">
            涵蓋動作數
          </p>
          <p class="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
            {{ summary.totalExercises }}
          </p>
        </div>
        <div class="min-w-0 text-center">
          <p class="text-[11px] leading-snug sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">
            資料紀錄筆數
          </p>
          <p class="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
            {{ summary.totalRecords }}
          </p>
        </div>
      </div>
      <div v-if="hasDashboardData" class="flex flex-wrap justify-center gap-2">
        <button
          v-for="buttonItem in summaryExerciseButtons"
          :key="buttonItem.key"
          type="button"
          class="px-3 py-1.5 rounded-lg text-sm font-bold border transition-all"
          :class="
            selectedSummaryKey === buttonItem.key
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-indigo-50 dark:hover:bg-zinc-800'
          "
          @click="selectedSummaryKey = buttonItem.key"
        >
          {{ buttonItem.label }}
        </button>
      </div>

      <BaseEmptyState
        v-if="hasDashboardData && summaryExerciseButtons.length === 0"
        icon="🗂️"
        title="目前篩選條件下沒有資料"
        description="請調整日期或篩選條件。"
      />
    </BaseCard>
  </div>
</template>
