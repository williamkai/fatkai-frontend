<script setup lang="ts">
import { computed } from 'vue'
import type { WorkoutLogItem } from '@/api/workout-log'
import WorkoutLogCard from './WorkoutLogCard.vue' // 引入剛剛的小卡片

const props = defineProps<{
  logs: WorkoutLogItem[]
  anchorDate: Date
}>()

const emit = defineEmits<{
  (e: 'edit', log: WorkoutLogItem): void // 改成 emit 整個 log 物件回去
  (e: 'delete', id: number): void
}>()

const formatDateKey = (date: Date) => {
  return date.toISOString().split('T')[0] ?? ''
}

const weeklyData = computed(() => {
  // ... (原本的日期計算邏輯保持不變) ...
  const startOfWeek = new Date(props.anchorDate)
  const day = startOfWeek.getDay()
  const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1)
  startOfWeek.setDate(diff)

  const days = []
  for (let i = 0; i < 7; i++) {
    const current = new Date(startOfWeek)
    current.setDate(startOfWeek.getDate() + i)
    const dateStr = formatDateKey(current)
    const dayLogs = props.logs.filter((log) => (log.start_time ?? '').startsWith(dateStr))
    const isToday = dateStr === formatDateKey(new Date())

    days.push({
      date: current,
      dateStr,
      dayName: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i], // 建議用縮寫比較不佔空間
      logs: dayLogs,
      isToday,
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
        :class="
          day.isToday
            ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
            : 'bg-white dark:bg-zinc-800 border-transparent text-gray-500 dark:text-gray-400'
        "
      >
        <div class="text-xs font-bold uppercase tracking-widest opacity-80">{{ day.dayName }}</div>
        <div class="text-lg font-black font-mono">{{ day.date.getDate() }}</div>
      </div>

      <div class="flex-1 space-y-2">
        <WorkoutLogCard
          v-for="log in day.logs"
          :key="log.id"
          :log="log"
          @click="emit('edit', log)"
          @delete="emit('delete', log.id)"
        />

        <div
          v-if="day.logs.length === 0"
          class="h-full min-h-[80px] border-2 border-dashed border-gray-100 dark:border-zinc-800 rounded-2xl flex items-center justify-center text-gray-300 dark:text-zinc-700 text-xs font-bold select-none group-hover:border-indigo-100 transition-colors"
        >
          Rest
        </div>
      </div>
    </div>
  </div>
</template>
