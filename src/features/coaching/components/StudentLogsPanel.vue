<script setup lang="ts">
import { formatUtcIsoToLocalYmd } from '@/core/utils/date'
import type { TraineeWorkoutSession } from '../types'
import { useTraineeWorkoutLogs } from '../composables/useTraineeWorkoutLogs'

const props = defineProps<{
  relationshipId: number
}>()

const { isLoading, list, total, queryParams, dateRange, handleSearch, changePage } =
  useTraineeWorkoutLogs(props.relationshipId)

const selectedLog = ref<TraineeWorkoutSession | null>(null)
const detailVisible = ref(false)

const openDetail = (log: TraineeWorkoutSession): void => {
  selectedLog.value = log
  detailVisible.value = true
}
</script>

<template>
  <div class="space-y-4" data-test="student-logs-panel">
    <div class="flex flex-col sm:flex-row gap-3">
      <el-input
        v-model="queryParams.keyword"
        placeholder="搜尋標題或備註"
        clearable
        data-test="student-keyword"
        @keyup.enter="handleSearch"
        @clear="handleSearch"
      />
      <el-date-picker
        v-model="dateRange"
        type="daterange"
        value-format="YYYY-MM-DD"
        start-placeholder="開始日期"
        end-placeholder="結束日期"
        class="w-full!"
      />
    </div>

    <div class="relative min-h-40">
      <BaseLoading :active="isLoading" text="讀取中..." theme="orange" />

      <BaseEmptyState
        v-if="!isLoading && list.length === 0"
        title="找不到訓練紀錄"
        description="學員可能還沒有紀錄，或換個關鍵字／日期範圍試試"
      />

      <div v-else class="space-y-3">
        <button
          v-for="log in list"
          :key="log.id"
          type="button"
          data-test="student-log"
          class="w-full text-left rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 p-4 hover:border-orange-500 transition-colors"
          @click="openDetail(log)"
        >
          <p class="font-bold dark:text-white">{{ log.title || '未命名訓練' }}</p>
          <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {{ formatUtcIsoToLocalYmd(log.start_time) }} · {{ log.sets.length }} 組 ·
            {{ log.total_volume }} kg
          </p>
          <p v-if="log.note" class="text-xs text-gray-400 mt-1 truncate">{{ log.note }}</p>
        </button>
      </div>

      <div v-if="total > (queryParams.per_page ?? 10)" class="flex justify-center pt-6">
        <el-pagination
          layout="prev, pager, next"
          small
          background
          :total="total"
          :page-size="queryParams.per_page"
          :current-page="queryParams.page"
          @current-change="changePage"
        />
      </div>
    </div>

    <TraineeWorkoutLogDetail v-model:visible="detailVisible" :log="selectedLog" />
  </div>
</template>
