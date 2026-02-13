<script setup lang="ts">
import { ref, computed } from 'vue'
import type { WorkoutLogItem } from '@/api/workout-log'
import { formatDateLocal } from '@/utils/date'
import { Calendar, ArrowRight } from '@element-plus/icons-vue'

const props = defineProps<{
  logs: WorkoutLogItem[]
  anchorDate: Date
}>()

const emit = defineEmits<{
  (e: 'select-log', log: WorkoutLogItem): void
  (e: 'add-log', date: string): void
}>()

// 1. 記錄目前選取的日期 (預設為今天)
const selectedDate = ref(formatDateLocal(new Date()))

// 取得月曆格子資料
const calendarData = computed(() => {
  const year = props.anchorDate.getFullYear()
  const month = props.anchorDate.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDayObj = new Date(year, month, 1)

  let startDay = firstDayObj.getDay()
  startDay = startDay === 0 ? 6 : startDay - 1

  const days = []
  // 補上個月空白
  for (let i = 0; i < startDay; i++) {
    days.push({ day: '', fullDate: '', logs: [] })
  }

  // 當月日期
  for (let i = 1; i <= daysInMonth; i++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`
    const isToday = dateStr === formatDateLocal(new Date())
    const dayLogs = props.logs.filter((log) => log.start_time.startsWith(dateStr))

    days.push({
      day: i,
      fullDate: dateStr,
      logs: dayLogs,
      isToday,
      isSelected: selectedDate.value === dateStr,
    })
  }
  return days
})

// 找出目前選定日期的所有紀錄
const selectedDayLogs = computed(() => {
  return props.logs.filter((log) => log.start_time.startsWith(selectedDate.value))
})

const handleDateClick = (dateStr: string) => {
  if (!dateStr) return
  selectedDate.value = dateStr
}

const weekDays = ['一', '二', '三', '四', '五', '六', '日']
</script>

<template>
  <div class="space-y-4">
    <div
      class="bg-white dark:bg-zinc-800 rounded-3xl p-4 md:p-6 border border-gray-100 dark:border-zinc-700/50 shadow-sm"
    >
      <div class="grid grid-cols-7 mb-4">
        <div
          v-for="wd in weekDays"
          :key="wd"
          class="text-center text-xs font-bold text-gray-400 uppercase"
        >
          {{ wd }}
        </div>
      </div>

      <div class="grid grid-cols-7 gap-1 md:gap-2">
        <div
          v-for="(cell, index) in calendarData"
          :key="index"
          @click="handleDateClick(cell.fullDate)"
          class="relative aspect-square rounded-xl border flex flex-col items-center justify-start pt-1 md:pt-2 transition-all cursor-pointer"
          :class="[
            !cell.day ? 'border-transparent cursor-default' : '',
            cell.day && !cell.isSelected
              ? 'border-gray-50 dark:border-zinc-700/50 bg-gray-50/50 dark:bg-zinc-900/30'
              : '',
            cell.isSelected
              ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-500/10 ring-1 ring-indigo-500'
              : '',
            cell.isToday && !cell.isSelected ? 'border-indigo-200 bg-white dark:bg-zinc-800' : '',
          ]"
        >
          <span
            v-if="cell.day"
            class="text-xs md:text-sm font-mono font-bold"
            :class="cell.isToday ? 'text-indigo-600' : 'text-gray-700 dark:text-gray-300'"
          >
            {{ cell.day }}
          </span>

          <div
            v-if="cell.logs?.length"
            class="mt-auto mb-2 flex flex-wrap gap-0.5 justify-center px-0.5"
          >
            <div
              v-for="log in cell.logs.slice(0, 3)"
              :key="log.id"
              class="w-1 h-1 md:w-1.5 md:h-1.5 rounded-full bg-indigo-500"
            ></div>
            <div v-if="cell.logs.length > 3" class="w-1 h-1 bg-gray-300 rounded-full"></div>
          </div>
        </div>
      </div>
    </div>

    <div
      class="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-gray-100 dark:border-zinc-800 shadow-sm"
    >
      <div class="flex items-center justify-between mb-4">
        <div class="flex items-center gap-2">
          <div
            class="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600"
          >
            <el-icon><Calendar /></el-icon>
          </div>
          <h3 class="font-bold text-gray-800 dark:text-white">{{ selectedDate }} 訓練詳情</h3>
        </div>
        <button
          @click="emit('add-log', selectedDate)"
          class="text-xs font-bold text-indigo-600 hover:underline"
        >
          + 新增紀錄
        </button>
      </div>

      <div v-if="selectedDayLogs.length > 0" class="space-y-2">
        <div
          v-for="log in selectedDayLogs"
          :key="log.id"
          @click="emit('select-log', log)"
          class="group flex items-center justify-between p-3 rounded-2xl bg-gray-50 dark:bg-zinc-800/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-all cursor-pointer border border-transparent hover:border-indigo-100 dark:hover:border-indigo-800"
        >
          <div class="flex flex-col">
            <span
              class="font-bold text-sm text-gray-800 dark:text-gray-200 group-hover:text-indigo-600 transition-colors"
            >
              {{ log.title }}
            </span>
            <span class="text-[10px] text-gray-400">
              {{ log.start_time.split('T')[1]?.slice(0, 5) || '00:00' }}
              <span v-if="log.sets?.length">· {{ log.sets.length }} 組動作</span>
            </span>
          </div>
          <el-icon class="text-gray-300 group-hover:text-indigo-400 transition-colors"
            ><ArrowRight
          /></el-icon>
        </div>
      </div>

      <div v-else class="py-8 text-center text-gray-400 italic text-sm">這天沒有訓練紀錄</div>
    </div>
  </div>
</template>

<style scoped>
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
</style>
