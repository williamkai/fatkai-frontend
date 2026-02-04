<script setup lang="ts">
import { computed } from 'vue'
import type { WorkoutLogItem } from '@/api/workout-log'
import { Delete } from '@element-plus/icons-vue' // 假設 VideoPlay 代表開始訓練

const props = defineProps<{
  logs: WorkoutLogItem[]
  anchorDate: Date
}>()

const emit = defineEmits<{
  (e: 'create'): void
  (e: 'delete', id: number): void
}>()

// 輔助函式：取得該日期的 YYYY-MM-DD
const formatDateKey = (date: Date) => {
  return date.toISOString().split('T')[0] ?? '' // 強制告訴 TS：如果是 undefined 就給空字串
}

// 核心邏輯：產生本週 7 天的資料結構
const weeklyData = computed(() => {
  const startOfWeek = new Date(props.anchorDate)
  const day = startOfWeek.getDay()
  const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1) // 調整到週一
  startOfWeek.setDate(diff)

  const days = []
  for (let i = 0; i < 7; i++) {
    const current = new Date(startOfWeek)
    current.setDate(startOfWeek.getDate() + i)
    const dateStr = formatDateKey(current)

    // 找出這天的所有訓練
    const dayLogs = props.logs.filter(log => (log.start_time ?? '').startsWith(dateStr))
 // 判斷是否為今天
    const isToday = dateStr === formatDateKey(new Date())

    days.push({
      date: current,
      dateStr,
      dayName: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i],
      logs: dayLogs,
      isToday
    })
  }
  return days
})
</script>

<template>
  <div class="grid grid-cols-1 md:grid-cols-7 gap-4">
    <div
      v-for="day in weeklyData"
      :key="day.dateStr"
      class="flex flex-col gap-2 group min-h-[150px]"
    >
      <div
        class="text-center p-2 rounded-xl border transition-colors"
        :class="day.isToday ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-white dark:bg-zinc-800 border-transparent text-gray-500 dark:text-gray-400'"
      >
        <div class="text-xs font-bold uppercase tracking-widest opacity-80">{{ day.dayName }}</div>
        <div class="text-lg font-black font-mono">{{ day.date.getDate() }}</div>
      </div>

      <div class="flex-1 space-y-2">
        <div
          v-for="log in day.logs"
          :key="log.id"
          class="bg-white dark:bg-zinc-800 p-3 rounded-2xl border border-gray-100 dark:border-zinc-700 shadow-sm hover:shadow-md hover:border-indigo-200 dark:hover:border-indigo-900 transition-all cursor-pointer group/card relative overflow-hidden"
        >
          <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-indigo-500"></div>

          <div class="pl-2">
            <h4 class="font-bold text-gray-800 dark:text-white truncate text-sm">{{ log.title }}</h4>
            <div class="text-xs text-gray-400 mt-1 flex justify-between items-center">
              <span>{{ log.sets.length }} Sets</span>
              <button
                @click.stop="emit('delete', log.id)"
                class="text-red-400 opacity-0 group-hover/card:opacity-100 transition-opacity p-1 hover:bg-red-50 rounded"
              >
                <el-icon><Delete /></el-icon>
              </button>
            </div>
          </div>
        </div>

        <div
          v-if="day.logs.length === 0"
          class="h-full min-h-[100px] border-2 border-dashed border-gray-100 dark:border-zinc-800 rounded-2xl flex items-center justify-center text-gray-300 dark:text-zinc-700 text-sm font-bold select-none group-hover:border-indigo-100 transition-colors"
        >
          Rest
        </div>
      </div>
    </div>
  </div>
</template>
