<script setup lang="ts">
import { formatDateLocal } from '@/core/utils/date'
import type { DietAnalyticsDailyRow } from '../types'

const props = defineProps<{
  year: number
  month: number
  daily: DietAnalyticsDailyRow[]
}>()

const today = formatDateLocal(new Date())

// daily 資料 map：key = "YYYY-MM-DD"
const dailyMap = computed(() => {
  const map = new Map<string, DietAnalyticsDailyRow>()
  for (const d of props.daily) {
    map.set(d.target_date, d)
  }
  return map
})

const calendarCells = computed(() => {
  const daysInMonth = new Date(props.year, props.month, 0).getDate()
  const firstDayObj = new Date(props.year, props.month - 1, 1)
  // 週一為第一天（0=週一...6=週日）
  let startDay = firstDayObj.getDay()
  startDay = startDay === 0 ? 6 : startDay - 1

  const cells: Array<{
    day: number | null
    dateStr: string
    isToday: boolean
    row: DietAnalyticsDailyRow | null
  }> = []

  // 補空白前置格
  for (let i = 0; i < startDay; i++) {
    cells.push({ day: null, dateStr: '', isToday: false, row: null })
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${props.year}-${String(props.month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    cells.push({
      day: d,
      dateStr,
      isToday: dateStr === today,
      row: dailyMap.value.get(dateStr) ?? null,
    })
  }

  return cells
})

// 格式化熱量：桌面版完整數字，手機版 abbr（1,345 / 1.3k）
const fmtCal = (cal: number): string => {
  return cal >= 1000
    ? `${(cal / 1000).toFixed(1)}k`
    : String(Math.round(cal))
}
</script>

<template>
  <BaseCard>
    <h3 class="font-bold text-base text-center mb-4">
      {{ year }} 年 {{ month }} 月 月曆
    </h3>

    <!-- 星期標頭 -->
    <div class="grid grid-cols-7 mb-2">
      <div
        v-for="wd in ['一', '二', '三', '四', '五', '六', '日']"
        :key="wd"
        class="text-center text-[10px] font-bold text-gray-400 uppercase"
      >
        {{ wd }}
      </div>
    </div>

    <!-- 日期格 -->
    <div class="grid grid-cols-7 gap-1">
      <div
        v-for="(cell, idx) in calendarCells"
        :key="idx"
        class="relative aspect-square rounded-xl border flex flex-col items-center justify-start pt-1 transition-all"
        :class="[
          !cell.day ? 'border-transparent' : '',
          cell.day && !cell.row ? 'border-gray-100 dark:border-zinc-700/50 bg-gray-50/50 dark:bg-zinc-900/30' : '',
          cell.row ? 'border-indigo-200 dark:border-indigo-700/60 bg-indigo-50 dark:bg-indigo-900/20' : '',
          cell.isToday ? 'ring-2 ring-indigo-400 dark:ring-indigo-500' : '',
        ]"
      >
        <!-- 日期數字 -->
        <span
          v-if="cell.day"
          class="text-[10px] sm:text-xs font-mono font-bold leading-tight"
          :class="cell.isToday ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-600 dark:text-gray-400'"
        >
          {{ cell.day }}
        </span>

        <!-- 熱量數字（有紀錄才顯示） -->
        <span
          v-if="cell.row"
          class="text-[9px] sm:text-[10px] font-mono font-bold text-indigo-600 dark:text-indigo-300 leading-tight mt-0.5 px-0.5 text-center"
        >
          {{ fmtCal(cell.row.total_calories) }}
        </span>
      </div>
    </div>

    <!-- 圖例 -->
    <div class="flex items-center gap-3 mt-3 justify-end text-[10px] text-gray-400 dark:text-zinc-500">
      <div class="flex items-center gap-1">
        <div class="w-3 h-3 rounded bg-indigo-100 dark:bg-indigo-900/30 border border-indigo-200" />
        <span>有紀錄</span>
      </div>
      <div class="flex items-center gap-1">
        <div class="w-3 h-3 rounded bg-gray-50 dark:bg-zinc-900/30 border border-gray-100" />
        <span>無紀錄</span>
      </div>
    </div>
  </BaseCard>
</template>
