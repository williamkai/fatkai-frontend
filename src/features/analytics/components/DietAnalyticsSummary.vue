<script setup lang="ts">
import type { DietAnalyticsRangeMeta, DietAnalyticsStats } from '../types'

defineProps<{
  meta: DietAnalyticsRangeMeta
  stats: DietAnalyticsStats
}>()

const fmt = (val: number | null, unit = '') => (val === null ? '—' : `${val}${unit}`)
</script>

<template>
  <BaseCard class="space-y-5">
    <h3 class="font-bold text-lg text-center">飲食分析總覽</h3>

    <!-- 區間覆蓋率 -->
    <div class="grid grid-cols-3 gap-2 sm:gap-6">
      <div class="min-w-0 text-center">
        <p class="text-[11px] leading-snug sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">
          區間曆日數
        </p>
        <p class="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
          {{ meta.calendar_day_count }}
        </p>
      </div>
      <div class="min-w-0 text-center border-x border-gray-100 dark:border-zinc-700 px-1 sm:px-2">
        <p class="text-[11px] leading-snug sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">
          有記錄日數
        </p>
        <p class="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
          {{ meta.logged_day_count }}
        </p>
      </div>
      <div class="min-w-0 text-center">
        <p class="text-[11px] leading-snug sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">
          記錄覆蓋率
        </p>
        <p class="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
          {{
            meta.log_coverage_ratio === null
              ? '—'
              : `${(meta.log_coverage_ratio * 100).toFixed(0)}%`
          }}
        </p>
      </div>
    </div>

    <div class="border-t border-gray-100 dark:border-zinc-700" />

    <!-- 每日平均營養素 -->
    <div>
      <p class="text-xs text-center text-gray-400 dark:text-zinc-500 mb-3">有記錄日平均攝取</p>
      <div class="grid grid-cols-5 gap-1 sm:gap-3 text-center">
        <div>
          <p class="text-[10px] sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">熱量</p>
          <p
            class="text-base sm:text-lg font-bold text-indigo-600 dark:text-indigo-400 tabular-nums"
          >
            {{ fmt(stats.avg_calories_per_logged_day) }}
          </p>
          <p class="text-[10px] text-gray-400 dark:text-zinc-500">kcal</p>
        </div>
        <div>
          <p class="text-[10px] sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">蛋白質</p>
          <p
            class="text-base sm:text-lg font-bold text-indigo-600 dark:text-indigo-400 tabular-nums"
          >
            {{ fmt(stats.avg_protein_per_logged_day) }}
          </p>
          <p class="text-[10px] text-gray-400 dark:text-zinc-500">g</p>
        </div>
        <div>
          <p class="text-[10px] sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">脂肪</p>
          <p
            class="text-base sm:text-lg font-bold text-indigo-600 dark:text-indigo-400 tabular-nums"
          >
            {{ fmt(stats.avg_fat_per_logged_day) }}
          </p>
          <p class="text-[10px] text-gray-400 dark:text-zinc-500">g</p>
        </div>
        <div>
          <p class="text-[10px] sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">碳水</p>
          <p
            class="text-base sm:text-lg font-bold text-indigo-600 dark:text-indigo-400 tabular-nums"
          >
            {{ fmt(stats.avg_carbohydrates_per_logged_day) }}
          </p>
          <p class="text-[10px] text-gray-400 dark:text-zinc-500">g</p>
        </div>
        <div>
          <p class="text-[10px] sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">鈉</p>
          <p
            class="text-base sm:text-lg font-bold text-indigo-600 dark:text-indigo-400 tabular-nums"
          >
            {{ fmt(stats.avg_sodium_per_logged_day) }}
          </p>
          <p class="text-[10px] text-gray-400 dark:text-zinc-500">mg</p>
        </div>
      </div>
    </div>
  </BaseCard>
</template>
