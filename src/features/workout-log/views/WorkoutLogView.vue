<script setup lang="ts">
import { formatUtcIsoToLocalYmd } from '@/core/utils/date'
import { CUSTOM_LOG_LIST_PAGE_SIZE } from '../composables/useWorkoutLog'

const {
  loading,
  logs,
  isRangeIncomplete,
  customListPage,
  customPagedLogs,
  viewMode,
  anchorDate,
  dateRange,
  keyword,
  navigateDate,
  fetchWorkoutLogs,
  deleteLog,
  isSessionManagerOpen,
  isSubmitting,
  editingLog,
  targetDate,
  defaultTitle,
  startWorkout,
  handleQuickCreate,
  openEditSession,
  handleSessionSubmit,
  handleDateRangeUpdate,
  pendingCount,
  isSyncing,
  syncNow,
} = useWorkoutLog()
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6 pb-24">
    <BasePageHeader
      title="健身日記"
      subtitle="NO PAIN, NO GAIN"
      icon="/images/workout-log/WorkoutLog.png"
      theme="orange"
      layout="center"
    />

    <div
      v-if="pendingCount > 0"
      class="flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-xs text-gray-600 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-gray-300"
    >
      <span>待同步 {{ pendingCount }} 筆</span>
      <button
        type="button"
        data-test="sync-now"
        :disabled="isSyncing"
        class="font-bold text-orange-600 dark:text-orange-400 disabled:text-gray-300 dark:disabled:text-zinc-600 disabled:cursor-not-allowed"
        @click="syncNow"
      >
        {{ isSyncing ? '同步中…' : '立即同步' }}
      </button>
    </div>

    <WorkoutLogToolbar
      v-model:view-mode="viewMode"
      v-model:keyword="keyword"
      :anchor-date="anchorDate"
      :date-range="dateRange"
      @update:date-range="handleDateRangeUpdate"
      @navigate="navigateDate"
      @search="fetchWorkoutLogs"
    />

    <div
      v-if="isRangeIncomplete"
      class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200"
    >
      此區間超過可載入上限，僅顯示部分紀錄，圖表／列表可能不完整，請縮小日期範圍。
    </div>

    <div class="relative min-h-100">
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
            v-for="log in customPagedLogs"
            :key="log.id"
            hoverable
            role="button"
            tabindex="0"
            :aria-label="`編輯 ${log.title || '未命名訓練'}`"
            class="flex justify-between items-center group cursor-pointer"
            @click="openEditSession(log)"
            @keydown.enter.prevent="openEditSession(log)"
            @keydown.space.prevent="openEditSession(log)"
          >
            <div class="flex items-center gap-4">
              <div
                class="w-12 h-12 rounded-2xl bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center text-2xl text-orange-600"
              >
                📝
              </div>
              <div>
                <h3 class="font-bold text-gray-900 dark:text-white text-lg">
                  {{ log.title || '未命名訓練' }}
                </h3>
                <div class="flex items-center gap-2 text-xs text-gray-500 font-medium mt-1">
                  <el-icon><i-ep-calendar /></el-icon>
                  <span>{{ formatUtcIsoToLocalYmd(log.start_time) }}</span>
                  <span class="w-1 h-1 rounded-full bg-gray-300"></span>
                  <span>{{ log.sets.length }} 組動作</span>
                </div>
              </div>
            </div>

            <div class="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                :aria-label="`編輯 ${log.title || '未命名訓練'}`"
                @click.stop="openEditSession(log)"
                class="p-2 text-gray-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition"
              >
                <el-icon><i-ep-edit-pen /></el-icon>
              </button>
              <button
                type="button"
                :aria-label="`刪除 ${log.title || '未命名訓練'}`"
                @click.stop="deleteLog(log.id)"
                class="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition"
                title="刪除"
              >
                <el-icon><i-ep-delete /></el-icon>
              </button>
            </div>
          </BaseCard>

          <BasePagination
            v-if="logs.length > CUSTOM_LOG_LIST_PAGE_SIZE"
            :total="logs.length"
            :page-size="CUSTOM_LOG_LIST_PAGE_SIZE"
            v-model:current-page="customListPage"
            theme="orange"
          />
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

    <button type="button" aria-label="開始新的訓練" @click="startWorkout" class="app-fab-solid">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
