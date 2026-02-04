<script setup lang="ts">
import { computed } from 'vue'
import type { WorkoutLogItem } from '@/api/workout-log'
import { Plus, Delete } from '@element-plus/icons-vue'
import { formatDateLocal } from '@/composables/useWorkoutLog' // ★ 引入剛剛寫好的工具

const props = defineProps<{
  logs: WorkoutLogItem[]
  anchorDate: Date
}>()

const emit = defineEmits<{
  (e: 'create'): void
  (e: 'delete', id: number): void
}>()

const weekDays = computed(() => {
  const d = new Date(props.anchorDate)
  const day = d.getDay()
  const diffToMon = day === 0 ? -6 : 1 - day

  const days = []

  // 取得「今天」的本地日期字串，用來判斷 isToday
  const todayStr = formatDateLocal(new Date())

  for (let i = 0; i < 7; i++) {
    // 依序產生 週一 ~ 週日 的 Date 物件
    const current = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffToMon + i)

    // ★★★ 修正 1：使用本地時間字串 (解決 UTC-8 導致變成昨天的問題) ★★★
    const dateStr = formatDateLocal(current)

    // ★★★ 修正 2：資料比對邏輯 ★★★
    // 後端回傳的是 start_time (ISO String)，我們要把它轉回 Date 物件，
    // 再轉成本地 YYYY-MM-DD，才能跟 dateStr 正確比對
    const dayLogs = props.logs.filter((log) => {
      if (!log.start_time) return false
      const logDate = new Date(log.start_time) // 轉成 JS Date
      return formatDateLocal(logDate) === dateStr // 比對本地日期字串
    })

    days.push({
      dateObj: current,
      dateStr: dateStr,
      // 使用 current.getDay() 直接取得正確的星期幾
      dayName: ['週日', '週一', '週二', '週三', '週四', '週五', '週六'][current.getDay()],
      logs: dayLogs,
      isToday: dateStr === todayStr,
    })
  }
  return days
})

const getVolume = (log: WorkoutLogItem) => {
  return log.sets.reduce((sum, s) => sum + s.weight * s.reps, 0)
}
</script>

<template>
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
    <div
      v-for="day in weekDays"
      :key="day.dateStr"
      class="min-h-[140px] rounded-2xl p-4 flex flex-col border transition-all"
      :class="[
        day.isToday
          ? 'bg-indigo-50/50 dark:bg-indigo-900/10 border-indigo-200 dark:border-indigo-800 ring-1 ring-indigo-500/20'
          : 'bg-white dark:bg-zinc-900 border-gray-100 dark:border-zinc-800',
      ]"
    >
      <div class="flex justify-between items-center mb-3">
        <div class="flex flex-col">
          <span class="text-xs font-bold text-gray-400 uppercase tracking-wider">{{
            day.dayName
          }}</span>
          <span class="text-sm font-black text-gray-800 dark:text-gray-200">{{
            day.dateStr.slice(5)
          }}</span>
        </div>
        <div v-if="day.isToday" class="w-2 h-2 rounded-full bg-indigo-500"></div>
      </div>

      <div class="flex-1 space-y-2">
        <template v-if="day.logs.length > 0">
          <div
            v-for="log in day.logs"
            :key="log.id"
            class="group relative bg-white dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 rounded-xl p-2.5 shadow-sm hover:shadow-md transition-all cursor-pointer"
          >
            <div class="flex justify-between items-start">
              <div>
                <h4 class="font-bold text-gray-900 dark:text-white text-sm line-clamp-1">
                  {{ log.title }}
                </h4>
                <p class="text-[10px] text-gray-400 mt-0.5">
                  {{ log.sets.length }} 組動作 · {{ getVolume(log) }} kg
                </p>
              </div>
              <button
                @click.stop="emit('delete', log.id)"
                class="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <el-icon><Delete /></el-icon>
              </button>
            </div>
          </div>
        </template>

        <div v-else class="h-full flex items-center justify-center">
          <div class="text-center group cursor-pointer" @click="emit('create')">
            <div
              class="w-8 h-8 rounded-full bg-gray-50 dark:bg-zinc-800 flex items-center justify-center mx-auto text-gray-300 group-hover:bg-indigo-50 group-hover:text-indigo-500 transition-colors"
            >
              <el-icon><Plus /></el-icon>
            </div>
            <span class="text-[10px] text-gray-300 mt-1 block group-hover:text-indigo-400"
              >休息日</span
            >
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
