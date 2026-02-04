<script setup lang="ts">
import { ref } from 'vue'
import { useWorkoutLog } from '@/composables/useWorkoutLog'
import { Plus } from '@element-plus/icons-vue'
import WorkoutSessionManager from '@/components/Workout/WorkoutSessionManager.vue'
import WorkoutLogHeader from '@/components/Workout/WorkoutLogHeader.vue'
import WorkoutLogWeekly from '@/components/Workout/WorkoutLogWeekly.vue'
import type { CreateWorkoutLogData } from '@/api/workout-log'

// 1. 邏輯層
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

// 2. 控制器
const isSessionManagerOpen = ref(false)

const startWorkout = () => {
  isSessionManagerOpen.value = true
}

const handleSessionSubmit = async (data: CreateWorkoutLogData) => {
  await createLog(data)
}
</script>

<template>
  <div class="max-w-6xl mx-auto space-y-6 pb-24">
    <WorkoutLogHeader
      v-model:view-mode="viewMode"
      v-model:keyword="keyword"
      :anchor-date="anchorDate"
      :date-range="dateRange"
      @navigate="navigateDate"
      @search="fetchWorkoutLogs"
    />

    <div v-if="loading" class="py-20 flex justify-center">
      <div
        class="animate-spin w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full"
      ></div>
    </div>

    <div v-else-if="viewMode === 'week'">
      <WorkoutLogWeekly
        :logs="logs"
        :anchor-date="anchorDate"
        @create="startWorkout"
        @delete="deleteLog"
      />
    </div>

    <div v-else class="space-y-3">
      <div v-if="logs.length === 0" class="text-center py-12 text-gray-400">沒有找到紀錄</div>
      <div
        v-for="log in logs"
        :key="log.id"
        class="bg-white dark:bg-zinc-800 p-4 rounded-2xl border border-gray-100 dark:border-zinc-700 flex justify-between items-center"
      >
        <div>
          <h3 class="font-bold text-gray-900 dark:text-white">{{ log.title }}</h3>
          <p class="text-xs text-gray-500">
            {{ log.start_time.split('T')[0] }} · {{ log.sets.length }} Sets
          </p>
        </div>
        <button @click="deleteLog(log.id)" class="text-gray-400 hover:text-red-500 p-2">
          <el-icon><Delete /></el-icon>
        </button>
      </div>
    </div>

    <button
      @click="startWorkout"
      class="fixed bottom-6 right-6 w-14 h-14 bg-indigo-600 text-white rounded-full shadow-2xl flex items-center justify-center text-2xl hover:bg-indigo-700 hover:scale-110 transition-all z-30"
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
