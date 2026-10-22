<script setup lang="ts">
import { GOAL_TYPE_LABEL } from '@/features/body-metric/types'
import {
  INSIGHTS_BODY_CLASS,
  INSIGHTS_LABEL_CLASS,
  INSIGHTS_METRIC_CLASS,
  INSIGHTS_MUTED_CLASS,
  INSIGHTS_TITLE_CLASS,
} from '../../constants/insightsTypography'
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
      <h3 :class="INSIGHTS_TITLE_CLASS">資料覆蓋與有效區間</h3>
      <p :class="[INSIGHTS_LABEL_CLASS, 'tabular-nums']">
        查詢 {{ meta.query_start_date }} ~ {{ meta.query_end_date }} · 目標：{{
          GOAL_TYPE_LABEL[meta.goal_type]
        }}
      </p>
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
      <div class="col-span-2 sm:col-span-1">
        <p :class="[INSIGHTS_LABEL_CLASS, 'mb-1']">有效區間</p>
        <div
          class="text-lg sm:text-xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums space-y-0.5"
        >
          <p class="whitespace-nowrap">起 {{ meta.effective_start_date }}</p>
          <p class="whitespace-nowrap">迄 {{ meta.effective_end_date }}</p>
        </div>
        <p :class="[INSIGHTS_BODY_CLASS, 'text-gray-400 mt-1']">
          {{ meta.effective_calendar_days }} 日
        </p>
      </div>
      <div>
        <p :class="[INSIGHTS_LABEL_CLASS, 'mb-1']">飲食覆蓋率</p>
        <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
          {{ coverageText }}
        </p>
        <p :class="INSIGHTS_MUTED_CLASS">
          {{ meta.diet_recorded_days }} 日有紀錄 · {{ meta.diet_imputed_days }} 日補值
        </p>
      </div>
      <div>
        <p :class="[INSIGHTS_LABEL_CLASS, 'mb-1']">體態紀錄</p>
        <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
          {{ meta.body_record_count }}
        </p>
        <p :class="INSIGHTS_MUTED_CLASS">筆</p>
      </div>
      <div>
        <p :class="[INSIGHTS_LABEL_CLASS, 'mb-1']">推估延續</p>
        <p :class="[INSIGHTS_METRIC_CLASS, 'text-indigo-600 dark:text-indigo-400']">
          {{ meta.days_after_last_body }}
        </p>
        <p :class="INSIGHTS_MUTED_CLASS">最後體態後曆日</p>
      </div>
    </div>
  </BaseCard>
</template>
