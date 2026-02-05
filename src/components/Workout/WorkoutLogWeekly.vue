<script setup lang="ts">
import { computed } from 'vue'
import type { WorkoutLogItem } from '@/api/workout-log'
import WorkoutLogCard from './WorkoutLogCard.vue'
import { Plus } from '@element-plus/icons-vue' // 引入 Plus icon

const props = defineProps<{
  logs: WorkoutLogItem[]
  anchorDate: Date
}>()

const emit = defineEmits<{
  (e: 'edit', log: WorkoutLogItem): void
  (e: 'delete', id: number): void
  (e: 'quick-create', dateStr: string, title?: string): void
}>()

// ★★★ 1. 新增本地時間工具函式 (解決時區問題) ★★★
const getLocalDateStr = (date: Date = new Date()) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// 修正 formatDateKey：改用本地時間字串
const formatDateKey = (date: Date) => {
  return getLocalDateStr(date)
}

const weeklyData = computed(() => {
  // --- 日期計算邏輯 ---
  const startOfWeek = new Date(props.anchorDate)
  const day = startOfWeek.getDay()
  const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1) // 調整為週一開始
  startOfWeek.setDate(diff)

  const days = []
  for (let i = 0; i < 7; i++) {
    const current = new Date(startOfWeek)
    current.setDate(startOfWeek.getDate() + i)

    const dateStr = formatDateKey(current)

    // 比對紀錄 (紀錄的 start_time 前端 ISO 也是本地時間組出來的，所以可以直接比對字串前綴)
    const dayLogs = props.logs.filter((log) => (log.start_time ?? '').startsWith(dateStr))

    // ★★★ 修正 isToday 判斷 ★★★
    // 拿當前格子日期 (dateStr) 跟 真正的今天 (getLocalDateStr()) 比對
    const isToday = dateStr === getLocalDateStr(new Date())
    const month = current.getMonth() + 1
    const date = current.getDate()
    days.push({
      date: current,
      dateStr,
      // 建議改用 '週一' 或 'Mon'，'星期一' 在手機上可能太寬
      dayName: ['週一', '週二', '週三', '週四', '週五', '週六', '週日'][i],
      dateLabel: `${month}/${date}`,
      logs: dayLogs,
      isToday,
    })
  }
  return days
})
const quickTags = ['胸 (Chest)', '背 (Back)', '腿 (Legs)', '有氧 (Cardio)']
</script>

<template>
  <div class="grid grid-cols-1 md:grid-cols-7 gap-4">
    <div
      v-for="day in weeklyData"
      :key="day.dateStr"
      class="flex flex-col gap-2 group min-h-[150px]"
    >
      <div
        class="text-center p-2 rounded-xl border transition-colors cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-700/50"
        :class="
          day.isToday
            ? 'bg-indigo-600 text-white border-indigo-600 shadow-md hover:!bg-indigo-700'
            : 'bg-white dark:bg-zinc-800 border-transparent text-gray-500 dark:text-gray-400'
        "
        @click="emit('quick-create', day.dateStr, '日常訓練')"
      >
        <div class="text-xs font-bold uppercase tracking-widest opacity-80">{{ day.dayName }}</div>
        <div class="text-lg font-black font-mono">{{ day.dateLabel }}</div>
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
          class="h-full min-h-[100px] rounded-2xl border-2 border-dashed border-gray-100 dark:border-zinc-800 hover:border-indigo-200 dark:hover:border-indigo-900 bg-gray-50/30 dark:bg-zinc-900/30 transition-all flex flex-col items-center justify-center gap-2 p-2 group/empty relative overflow-hidden"
        >
          <div
            class="text-gray-300 dark:text-zinc-700 text-xs font-bold select-none transition-opacity absolute hidden md:block md:group-hover/empty:opacity-0"
          >
            Rest
          </div>

          <div
            class="transition-all duration-300 transform flex flex-wrap justify-center gap-1.5 z-10 w-full opacity-100 translate-y-0 md:opacity-0 md:translate-y-2 md:group-hover/empty:opacity-100 md:group-hover/empty:translate-y-0"
          >
            <button
              @click="emit('quick-create', day.dateStr, '日常訓練')"
              class="w-full mb-1 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-xs font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors flex items-center justify-center gap-1"
            >
              <el-icon><Plus /></el-icon> 新增紀錄
            </button>

            <button
              v-for="tag in quickTags"
              :key="tag"
              @click="emit('quick-create', day.dateStr, tag)"
              class="px-2 py-1 rounded-md bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-[10px] text-gray-500 hover:text-indigo-500 hover:border-indigo-300 transition-colors shadow-sm"
            >
              {{ tag }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
