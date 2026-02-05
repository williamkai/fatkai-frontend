<script setup lang="ts">
import { computed } from 'vue'
import type { WorkoutLogItem } from '@/api/workout-log'

const props = defineProps<{
  logs: WorkoutLogItem[]
  anchorDate: Date
}>()

// 取得當月天數與第一天是星期幾
const calendarData = computed(() => {
  const year = props.anchorDate.getFullYear()
  const month = props.anchorDate.getMonth()

  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDayObj = new Date(year, month, 1)
  // getDay(): 0(Sun) - 6(Sat). 我們習慣週一開始，所以要做轉換
  // 轉換後: 0(Mon) ... 6(Sun)
  let startDay = firstDayObj.getDay()
  startDay = startDay === 0 ? 6 : startDay - 1

  const days = []

  // 1. 補前面的空白 (上個月)
  for (let i = 0; i < startDay; i++) {
    days.push({ day: '', fullDate: '', logs: [] })
  }

  // 2. 當月日期
  for (let i = 1; i <= daysInMonth; i++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`
    const isToday = dateStr === new Date().toISOString().split('T')[0]

    // 找出這天的 logs
    const dayLogs = props.logs.filter((log) => log.start_time.startsWith(dateStr))

    days.push({
      day: i,
      fullDate: dateStr,
      logs: dayLogs,
      isToday,
    })
  }

  return days
})

const weekDays = ['一', '二', '三', '四', '五', '六', '日']
</script>

<template>
  <div
    class="bg-white dark:bg-zinc-800 rounded-3xl p-6 border border-gray-100 dark:border-zinc-700/50 shadow-sm"
  >
    <div class="grid grid-cols-7 mb-4">
      <div
        v-for="wd in weekDays"
        :key="wd"
        class="text-center text-xs font-bold text-gray-400 uppercase tracking-widest"
      >
        {{ wd }}
      </div>
    </div>

    <div class="grid grid-cols-7 gap-2 md:gap-4">
      <div
        v-for="(cell, index) in calendarData"
        :key="index"
        class="relative aspect-square rounded-xl border flex flex-col items-center justify-start pt-2 transition-all"
        :class="[
          !cell.day
            ? 'border-transparent'
            : 'border-gray-50 dark:border-zinc-700/50 bg-gray-50/50 dark:bg-zinc-900/30 hover:border-indigo-300 dark:hover:border-indigo-500',
          cell.isToday ? 'ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-zinc-800' : '',
        ]"
      >
        <span
          v-if="cell.day"
          class="text-sm font-mono font-bold"
          :class="
            cell.isToday
              ? 'text-indigo-600 dark:text-indigo-400'
              : 'text-gray-700 dark:text-gray-300'
          "
        >
          {{ cell.day }}
        </span>

        <div v-if="cell.logs?.length" class="mt-1 md:mt-2 flex flex-wrap gap-1 justify-center px-1">
          <div
            v-for="log in cell.logs"
            :key="log.id"
            class="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 shadow-sm"
            :title="log.title"
          ></div>
        </div>

        <div
          v-if="cell.logs?.length"
          class="absolute z-20 bottom-full mb-2 left-1/2 -translate-x-1/2 w-32 bg-gray-900 text-white text-xs p-2 rounded-lg opacity-0 hover:opacity-100 pointer-events-none transition-opacity hidden md:block shadow-xl"
        >
          <div v-for="log in cell.logs" :key="log.id" class="truncate">• {{ log.title }}</div>
        </div>
      </div>
    </div>
  </div>
</template>
