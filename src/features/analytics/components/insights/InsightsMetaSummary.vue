<script setup lang="ts">
import { GOAL_TYPE_LABEL } from '@/features/user/types'
import type { InsightsMeta } from '../../types'

const props = defineProps<{
  meta: InsightsMeta
}>()

const coverageText = computed(() => {
  const ratio = props.meta.diet_coverage_ratio
  if (ratio === null) return '—'
  return `${(ratio * 100).toFixed(0)}%`
})
</script>

<template>
  <BaseCard class="space-y-4">
    <div class="text-center space-y-0.5">
      <h3 class="font-bold text-base sm:text-lg">資料覆蓋與有效區間</h3>
      <p class="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 tabular-nums">
        查詢 {{ meta.query_start_date }} ~ {{ meta.query_end_date }} · 目標：{{
          GOAL_TYPE_LABEL[meta.goal_type]
        }}
      </p>
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
      <div class="col-span-2 sm:col-span-1">
        <p class="text-xs text-gray-500 dark:text-zinc-400 mb-1">有效區間</p>
        <div
          class="text-base sm:text-lg font-bold text-indigo-600 dark:text-indigo-400 tabular-nums space-y-0.5"
        >
          <p class="whitespace-nowrap">起 {{ meta.effective_start_date }}</p>
          <p class="whitespace-nowrap">迄 {{ meta.effective_end_date }}</p>
        </div>
        <p class="text-sm text-gray-400 mt-1">{{ meta.effective_calendar_days }} 曆日</p>
      </div>
      <div>
        <p class="text-xs text-gray-500 dark:text-zinc-400 mb-1">飲食覆蓋率</p>
        <p class="text-2xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
          {{ coverageText }}
        </p>
        <p class="text-xs text-gray-400">
          {{ meta.diet_recorded_days }} 日有紀錄 · {{ meta.diet_imputed_days }} 日補值
        </p>
      </div>
      <div>
        <p class="text-xs text-gray-500 dark:text-zinc-400 mb-1">體態紀錄</p>
        <p class="text-2xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
          {{ meta.body_record_count }}
        </p>
        <p class="text-xs text-gray-400">筆</p>
      </div>
      <div>
        <p class="text-xs text-gray-500 dark:text-zinc-400 mb-1">推估延續</p>
        <p class="text-2xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
          {{ meta.days_after_last_body }}
        </p>
        <p class="text-xs text-gray-400">最後體態後曆日</p>
      </div>
    </div>
  </BaseCard>
</template>
