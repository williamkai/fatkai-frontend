<script setup lang="ts">
import WorkoutLogToolbar from '@/features/workout-log/components/WorkoutLogToolbar.vue'
import StudentWorkoutCalendar from './StudentWorkoutCalendar.vue'
import TraineeWorkoutLogCard from './TraineeWorkoutLogCard.vue'
import type { TraineeWorkoutSession } from '../types'
import { useTraineeWorkoutLogs } from '../composables/useTraineeWorkoutLogs'

const props = defineProps<{
  relationshipId: number
}>()

const {
  isLoading,
  loadError,
  fetchData,
  list,
  total,
  queryParams,
  viewMode,
  anchorDate,
  dateRange,
  logDays,
  isRangeIncomplete,
  navigateDate,
  handleDateRangeUpdate,
  handleSearch,
  changePage,
} = useTraineeWorkoutLogs(props.relationshipId)

const selectedLog = ref<TraineeWorkoutSession | null>(null)
const detailVisible = ref(false)

const openDetail = (log: TraineeWorkoutSession): void => {
  selectedLog.value = log
  detailVisible.value = true
}
</script>

<template>
  <div class="min-w-0 space-y-4" data-test="student-logs-panel">
    <WorkoutLogToolbar
      :view-mode="viewMode"
      :keyword="queryParams.keyword ?? ''"
      :anchor-date="anchorDate"
      :date-range="dateRange"
      @update:view-mode="viewMode = $event"
      @update:keyword="queryParams.keyword = $event"
      @update:date-range="handleDateRangeUpdate"
      @navigate="navigateDate"
      @search="handleSearch"
    />

    <div class="flex flex-wrap items-center justify-between gap-2 px-1">
      <p class="text-xs text-gray-500 dark:text-gray-400" aria-live="polite">
        <template v-if="isLoading">正在查詢訓練紀錄…</template>
        <template v-else
          >此區間共 {{ total }} 筆<template v-if="viewMode === 'custom'">
            · 本頁 {{ list.length }} 筆</template
          ></template
        >
      </p>
    </div>

    <p
      v-if="!isLoading && isRangeIncomplete"
      class="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
    >
      此區間紀錄較多，月曆／週覽僅顯示已載入的
      {{ list.length }} 筆。請用自訂日期縮小範圍，查看完整紀錄。
    </p>

    <div class="relative min-h-40">
      <BaseLoading :active="isLoading" text="讀取中..." theme="orange" />

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && viewMode === 'custom' && list.length === 0"
        title="找不到訓練紀錄"
        description="學員可能還沒有紀錄，或換個關鍵字／日期範圍試試"
      />

      <StudentWorkoutCalendar
        v-else-if="!isLoading && viewMode !== 'custom'"
        :view-mode="viewMode"
        :date-range="dateRange"
        :log-days="logDays"
        :is-range-incomplete="isRangeIncomplete"
        @open="openDetail"
      />

      <div v-else-if="!isLoading" class="space-y-5">
        <section v-for="day in logDays" :key="day.date" class="space-y-2">
          <h3
            class="flex items-center gap-2 px-1 text-sm font-bold text-gray-600 dark:text-gray-300"
          >
            <el-icon class="text-orange-500"><i-ep-calendar /></el-icon>
            {{ day.date || '日期不明' }}
          </h3>
          <div class="grid gap-3 sm:grid-cols-2">
            <TraineeWorkoutLogCard
              v-for="log in day.logs"
              :key="log.id"
              :log="log"
              @open="openDetail"
            />
          </div>
        </section>
      </div>

      <div
        v-if="!isLoading && viewMode === 'custom' && total > (queryParams.per_page ?? 10)"
        class="flex justify-center pt-6"
      >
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
