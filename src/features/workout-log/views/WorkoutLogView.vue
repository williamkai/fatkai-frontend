<script setup lang="ts">
import { formatDateLocal } from '@/core/date'
import { useWorkoutLog } from '../composables/useWorkoutLog'
import type { CreateWorkoutLogData, WorkoutLogItem } from '../types'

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
  updateLog,
  deleteLog,
} = useWorkoutLog()

const isSessionManagerOpen = ref(false)
const isSubmitting = ref(false)
const editingLog = ref<WorkoutLogItem | null>(null)
const targetDate = ref('')
const defaultTitle = ref('日常訓練')

const startWorkout = () => {
  editingLog.value = null
  targetDate.value = formatDateLocal()
  defaultTitle.value = '日常訓練'
  isSessionManagerOpen.value = true
}

const handleQuickCreate = (dateStr: string, title: string = '日常訓練') => {
  editingLog.value = null
  targetDate.value = dateStr
  defaultTitle.value = title
  isSessionManagerOpen.value = true
}

const openEditSession = (log: WorkoutLogItem) => {
  editingLog.value = log
  isSessionManagerOpen.value = true
}

const handleSessionSubmit = async (data: CreateWorkoutLogData) => {
  isSubmitting.value = true // 開啟 Loading 防止連點
  try {
    let isSuccess = false
    if (editingLog.value) {
      isSuccess = await updateLog(editingLog.value.id, data)
    } else {
      isSuccess = await createLog(data)
    }

    if (!isSuccess) return // 失敗就中斷，不關閉視窗

    isSessionManagerOpen.value = false
    editingLog.value = null
  } catch (error) {
    console.error(error)
  } finally {
    isSubmitting.value = false // 無論成功失敗，都解除 Loading 狀態
  }
}

const handleDateRangeUpdate = (newRange: { start: string; end: string }) => {
  dateRange.value = newRange
  if (newRange.start && newRange.end) {
    fetchWorkoutLogs()
  }
}
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6 pb-24">
    <PageHeader
      title="健身日記"
      subtitle="NO PAIN, NO GAIN"
      icon="🏋️‍♂️"
      theme="orange"
      layout="center"
    />

    <WorkoutLogToolbar
      v-model:view-mode="viewMode"
      v-model:keyword="keyword"
      :anchor-date="anchorDate"
      :date-range="dateRange"
      @update:date-range="handleDateRangeUpdate"
      @navigate="navigateDate"
      @search="fetchWorkoutLogs"
    />

    <div class="relative min-h-[400px]">
      <BaseLoading :active="loading" text="讀取訓練紀錄..." theme="orange" />

      <div v-if="!loading">
        <div v-if="viewMode === 'week'">
          <WorkoutLogWeekly
            :logs="logs"
            :anchor-date="anchorDate"
            @create="startWorkout"
            @edit="openEditSession"
            @delete="deleteLog"
            @quick-create="handleQuickCreate"
          />
        </div>

        <div v-else-if="viewMode === 'month'">
          <WorkoutLogMonthly
            :logs="logs"
            :anchor-date="anchorDate"
            @select-log="openEditSession"
            @add-log="(date: string) => handleQuickCreate(date, '日常訓練')"
            @delete="deleteLog"
          />
        </div>

        <div v-else class="space-y-3">
          <BaseEmptyState
            v-if="logs.length === 0"
            icon="📝"
            title="沒有相關紀錄"
            description="試著切換日期範圍，或是新增一筆訓練"
            action-label="開始訓練"
            theme="orange"
            @action="startWorkout"
          />

          <BaseCard
            v-for="log in logs"
            :key="log.id"
            hoverable
            class="flex justify-between items-center group cursor-pointer"
            @click="openEditSession(log)"
          >
            <div class="flex items-center gap-4">
              <div
                class="w-12 h-12 rounded-2xl bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center text-2xl text-orange-600"
              >
                📝
              </div>
              <div>
                <h3 class="font-bold text-gray-900 dark:text-white text-lg">
                  {{ log.title }}
                </h3>
                <div class="flex items-center gap-2 text-xs text-gray-500 font-medium mt-1">
                  <el-icon><i-ep-calendar /></el-icon>
                  <span>{{ log.start_time.split('T')[0] }}</span>
                  <span class="w-1 h-1 rounded-full bg-gray-300"></span>
                  <span>{{ log.sets.length }} 組動作</span>
                </div>
              </div>
            </div>

            <div class="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                @click.stop="openEditSession(log)"
                class="p-2 text-gray-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition"
              >
                <el-icon><i-ep-edit-pen /></el-icon>
              </button>
              <button
                @click.stop="deleteLog(log.id)"
                class="fixed bottom-6 right-4 z-50 w-14 h-14 flex items-center justify-center rounded-full active:scale-95 transition-all duration-300 bg-white/20 dark:bg-zinc-900/20 backdrop-blur-md border border-white/40 dark:border-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.15)] text-gray-700 dark:text-gray-200 hover:bg-white/30 dark:hover:bg-zinc-900/30 hover:shadow-[0_10px_40px_rgba(0,0,0,0.2)]"
              >
                <el-icon><i-ep-delete /></el-icon>
              </button>
            </div>
          </BaseCard>
        </div>
      </div>
    </div>

    <WorkoutSessionManager
      v-model:visible="isSessionManagerOpen"
      :record-date="targetDate"
      :default-title="defaultTitle"
      :edit-data="editingLog"
      :is-submitting="isSubmitting"
      @submit="handleSessionSubmit"
    />

    <button
      @click="startWorkout"
      class="fixed bottom-6 right-4 z-50 w-14 h-14 flex items-center justify-center rounded-full active:scale-95 transition-all duration-300 bg-white dark:bg-zinc-900 border-2 border-gray-400 dark:border-zinc-500 shadow-md text-gray-700 dark:text-gray-200 hover:border-gray-500 dark:hover:border-zinc-400 hover:shadow-lg"
    >
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
