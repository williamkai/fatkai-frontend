<script setup lang="ts">
import type {
  DietAnalyticsMonthBucket,
  DietAnalyticsRangeMeta,
  DietAnalyticsStats,
} from '../../types'

interface SelectedMonth {
  year: number
  month: number
}

const props = defineProps<{
  meta: DietAnalyticsRangeMeta
  stats: DietAnalyticsStats
  selectedMonth: SelectedMonth | null
  monthBucket: DietAnalyticsMonthBucket | null
}>()

const isRangeMode = computed(() => props.selectedMonth === null)

const title = computed(() => {
  if (isRangeMode.value) return '查詢區間摘要'
  const bucket = props.monthBucket
  if (!bucket) return '月份摘要'
  return `${bucket.year} 年 ${bucket.month} 月摘要`
})

const subtitle = computed(() => {
  if (!isRangeMode.value) return null
  return `${props.meta.start_date} ~ ${props.meta.end_date}`
})

const calendarDayCount = computed(() => {
  if (isRangeMode.value) return props.meta.calendar_day_count
  return props.monthBucket?.calendar_day_count ?? null
})

const loggedDayCount = computed(() => {
  if (isRangeMode.value) return props.meta.logged_day_count
  return props.monthBucket?.logged_day_count ?? null
})

const coverageText = computed(() => {
  const ratio = isRangeMode.value
    ? props.meta.log_coverage_ratio
    : (props.monthBucket?.log_coverage_ratio ?? null)
  if (ratio === null) return '—'
  return `${(ratio * 100).toFixed(0)}%`
})

const loggedDayLabel = computed(() => {
  if (isRangeMode.value) return '有記錄日數'
  return '記錄日數'
})

const loggedDayDisplay = computed(() => {
  const logged = loggedDayCount.value
  const calendar = calendarDayCount.value
  if (logged === null || calendar === null) return '—'
  if (isRangeMode.value) return String(logged)
  return `${logged}/${calendar}`
})

const avgCalories = computed(() =>
  isRangeMode.value
    ? props.stats.avg_calories_per_logged_day
    : (props.monthBucket?.avg_calories_per_logged_day ?? null),
)

const avgProtein = computed(() =>
  isRangeMode.value
    ? props.stats.avg_protein_per_logged_day
    : (props.monthBucket?.avg_protein_per_logged_day ?? null),
)

const avgFat = computed(() =>
  isRangeMode.value
    ? props.stats.avg_fat_per_logged_day
    : (props.monthBucket?.avg_fat_per_logged_day ?? null),
)

const avgCarbs = computed(() =>
  isRangeMode.value
    ? props.stats.avg_carbohydrates_per_logged_day
    : (props.monthBucket?.avg_carbohydrates_per_logged_day ?? null),
)

const avgSodium = computed(() =>
  isRangeMode.value
    ? props.stats.avg_sodium_per_logged_day
    : (props.monthBucket?.avg_sodium_per_logged_day ?? null),
)

const fmt = (val: number | null): string => {
  if (val === null) return '—'
  return String(Math.round(val))
}
</script>

<template>
  <BaseCard v-if="isRangeMode || monthBucket" class="space-y-4">
    <div class="text-center space-y-0.5">
      <h3 class="font-bold text-base sm:text-lg">{{ title }}</h3>
      <p v-if="subtitle" class="text-xs sm:text-sm text-gray-500 dark:text-zinc-400">
        {{ subtitle }}
      </p>
    </div>

    <div class="grid grid-cols-3 gap-2 sm:gap-4 text-center">
      <div class="min-w-0">
        <p class="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mb-1">
          {{ isRangeMode ? '區間曆日數' : '曆日數' }}
        </p>
        <p class="text-lg sm:text-2xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
          {{ calendarDayCount ?? '—' }}
        </p>
      </div>
      <div class="min-w-0 border-x border-gray-100 dark:border-zinc-700 px-1 sm:px-2">
        <p class="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mb-1">
          {{ loggedDayLabel }}
        </p>
        <p class="text-lg sm:text-2xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
          {{ loggedDayDisplay }}
        </p>
      </div>
      <div class="min-w-0">
        <p class="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mb-1">記錄覆蓋率</p>
        <p class="text-lg sm:text-2xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
          {{ coverageText }}
        </p>
      </div>
    </div>

    <div class="border-t border-gray-100 dark:border-zinc-700" />

    <div>
      <p class="text-xs sm:text-sm text-center text-gray-400 dark:text-zinc-500 mb-3">
        有記錄日平均攝取
      </p>
      <div class="grid grid-cols-5 gap-1 sm:gap-3 text-center">
        <div>
          <p class="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mb-1">熱量</p>
          <p
            class="text-lg sm:text-2xl font-bold tabular-nums text-indigo-600 dark:text-indigo-400"
          >
            {{ fmt(avgCalories) }}
          </p>
          <p class="text-xs text-gray-400 dark:text-zinc-500">kcal</p>
        </div>
        <div>
          <p class="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mb-1">蛋白質</p>
          <p
            class="text-lg sm:text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300"
          >
            {{ fmt(avgProtein) }}
          </p>
          <p class="text-xs text-gray-400 dark:text-zinc-500">g</p>
        </div>
        <div>
          <p class="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mb-1">脂肪</p>
          <p class="text-lg sm:text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-300">
            {{ fmt(avgFat) }}
          </p>
          <p class="text-xs text-gray-400 dark:text-zinc-500">g</p>
        </div>
        <div>
          <p class="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mb-1">碳水</p>
          <p class="text-lg sm:text-2xl font-bold tabular-nums text-sky-700 dark:text-sky-300">
            {{ fmt(avgCarbs) }}
          </p>
          <p class="text-xs text-gray-400 dark:text-zinc-500">g</p>
        </div>
        <div>
          <p class="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mb-1">鈉</p>
          <p class="text-lg sm:text-2xl font-bold tabular-nums text-gray-700 dark:text-zinc-300">
            {{ fmt(avgSodium) }}
          </p>
          <p class="text-xs text-gray-400 dark:text-zinc-500">mg</p>
        </div>
      </div>
    </div>
  </BaseCard>
</template>
