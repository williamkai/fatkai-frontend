<script setup lang="ts">
import { ref } from 'vue'
import { useWorkoutLog } from '@/composables/useWorkoutLog'
import { Plus, Delete } from '@element-plus/icons-vue'
import WorkoutSessionManager from '@/components/Workout/WorkoutSessionManager.vue'
import WorkoutLogHeader from '@/components/Workout/WorkoutLogHeader.vue'
import WorkoutLogWeekly from '@/components/Workout/WorkoutLogWeekly.vue'
// 1. 新增：引入月視圖組件 (等下會建立)
import WorkoutLogMonthly from '@/components/Workout/WorkoutLogMonthly.vue'
import type { CreateWorkoutLogData } from '@/api/workout-log'

const {
  loading,
  logs,
  viewMode,
  anchorDate,
  dateRange,
  keyword,
  navigateDate,
  fetchWorkoutLogs,
  createLog,
  deleteLog,
} = useWorkoutLog()

const isSessionManagerOpen = ref(false)

const startWorkout = () => {
  isSessionManagerOpen.value = true
}

const handleSessionSubmit = async (data: CreateWorkoutLogData) => {
  await createLog(data)
}

const handleDateRangeUpdate = (newRange: { start: string; end: string }) => {
  dateRange.value = newRange
  if (newRange.start && newRange.end) {
    fetchWorkoutLogs()
  }
}
</script>

<template>
  <div class="max-w-6xl mx-auto space-y-6 pb-24">
    <WorkoutLogHeader
      v-model:view-mode="viewMode"
      v-model:keyword="keyword"
      :anchor-date="anchorDate"
      :date-range="dateRange"
      @update:date-range="handleDateRangeUpdate"
      @navigate="navigateDate"
      @search="fetchWorkoutLogs"
    />

    <div v-if="loading" class="py-20 flex justify-center">
      <div class="animate-spin w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full"></div>
    </div>

    <div v-else-if="viewMode === 'week'">
      <WorkoutLogWeekly
        :logs="logs"
        :anchor-date="anchorDate"
        @create="startWorkout"
        @delete="deleteLog"
      />
    </div>

    <div v-else-if="viewMode === 'month'">
      <WorkoutLogMonthly
        :logs="logs"
        :anchor-date="anchorDate"
        @delete="deleteLog"
      />
    </div>

    <div v-else class="space-y-3">
      <div v-if="logs.length === 0" class="flex flex-col items-center py-12 text-gray-400">
         <span class="text-4xl mb-2">🤔</span>
         <p>沒有找到這段時間的紀錄</p>
      </div>

      <div
        v-for="log in logs"
        :key="log.id"
        class="bg-white dark:bg-zinc-800 p-4 rounded-2xl border border-gray-100 dark:border-zinc-700 flex justify-between items-center shadow-sm hover:shadow-md transition-shadow"
      >
        <div class="flex items-center gap-4">
           <div class="w-12 h-12 rounded-full bg-indigo-50 dark:bg-zinc-700 flex items-center justify-center text-xl">
             📝
           </div>
           <div>
            <h3 class="font-bold text-gray-900 dark:text-white text-lg">{{ log.title }}</h3>
            <p class="text-xs text-gray-500 font-mono mt-1">
              {{ log.start_time.split('T')[0] }} · {{ log.sets.length }} Sets
            </p>
          </div>
        </div>
        <button @click="deleteLog(log.id)" class="text-gray-400 hover:text-red-500 p-2 hover:bg-red-50 rounded-lg transition-colors">
          <el-icon><Delete /></el-icon>
        </button>
      </div>
    </div>

    <button
      @click="startWorkout"
      class="fixed bottom-8 right-8 w-16 h-16 bg-indigo-600 text-white rounded-full shadow-2xl flex items-center justify-center text-3xl hover:bg-indigo-700 hover:scale-110 active:scale-95 transition-all z-30"
    >
      <el-icon><Plus /></el-icon>
    </button>

    <WorkoutSessionManager
      v-model:visible="isSessionManagerOpen"
      :record-date="new Date().toISOString().split('T')[0] ?? ''"
      @submit="handleSessionSubmit"
    />
  </div>
</template>
