<script setup lang="ts">
import type { DietAnalyticsMonthBucket } from '../types'

interface SelectedMonth {
  year: number
  month: number
}

const props = defineProps<{
  byMonth: DietAnalyticsMonthBucket[]
  selectedMonth: SelectedMonth | null
  queryYear: number
  queryStartDate: string
  queryEndDate: string
}>()

const emit = defineEmits<{
  (e: 'select', year: number, month: number): void
  (e: 'clear'): void
}>()

const MONTH_LABELS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

const isAllSelected = computed(() => props.selectedMonth === null)

// 判斷該月是否在查詢區間內
const isMonthInRange = (month: number): boolean => {
  const start = new Date(props.queryStartDate)
  const end = new Date(props.queryEndDate)
  const monthStart = new Date(props.queryYear, month - 1, 1)
  const monthEnd = new Date(props.queryYear, month, 0)
  return monthStart <= end && monthEnd >= start
}

// 判斷該月是否有紀錄
const hasRecord = (month: number): boolean => {
  return props.byMonth.some((b) => b.year === props.queryYear && b.month === month)
}

const isMonthSelected = (month: number): boolean => {
  return props.selectedMonth?.year === props.queryYear && props.selectedMonth?.month === month
}

const handleMonthClick = (month: number) => {
  if (!isMonthInRange(month)) return
  if (isMonthSelected(month)) {
    emit('clear')
  } else {
    emit('select', props.queryYear, month)
  }
}
</script>

<template>
  <div
    class="bg-white/60 dark:bg-zinc-800/60 backdrop-blur-md p-2 rounded-3xl shadow-sm border border-white/20 dark:border-zinc-700/50"
  >
    <div class="flex gap-2 overflow-x-auto no-scrollbar pb-1">
      <!-- 全部 pill -->
      <button
        type="button"
        class="flex-none px-4 py-3 rounded-2xl cursor-pointer transition-all duration-300 flex flex-col items-center gap-1 border-2 min-w-14"
        :class="
          isAllSelected
            ? 'bg-indigo-600 border-indigo-600 shadow-lg shadow-indigo-200 dark:shadow-none'
            : 'bg-white dark:bg-zinc-900 border-transparent hover:bg-gray-50 dark:hover:bg-zinc-800'
        "
        @click="emit('clear')"
      >
        <span
          class="text-[10px] font-bold uppercase tracking-widest"
          :class="isAllSelected ? 'text-indigo-100' : 'text-gray-400'"
        >
          全部
        </span>
        <span
          class="text-sm font-black"
          :class="isAllSelected ? 'text-white' : 'text-gray-700 dark:text-gray-200'"
        >
          {{ queryYear }}
        </span>
      </button>

      <!-- 1~12 月 pill -->
      <button
        v-for="month in 12"
        :key="month"
        type="button"
        class="flex-none w-14 p-3 rounded-2xl transition-all duration-300 flex flex-col items-center gap-1 border-2"
        :class="[
          !isMonthInRange(month) ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer',
          isMonthSelected(month)
            ? 'bg-indigo-600 border-indigo-600 shadow-lg shadow-indigo-200 dark:shadow-none'
            : 'bg-white dark:bg-zinc-900 border-transparent hover:bg-gray-50 dark:hover:bg-zinc-800',
        ]"
        :disabled="!isMonthInRange(month)"
        @click="handleMonthClick(month)"
      >
        <span
          class="text-[10px] font-bold uppercase tracking-widest"
          :class="isMonthSelected(month) ? 'text-indigo-100' : 'text-gray-400'"
        >
          {{ String(month).padStart(2, '0') }}
        </span>
        <span
          class="text-sm font-black"
          :class="isMonthSelected(month) ? 'text-white' : 'text-gray-700 dark:text-gray-200'"
        >
          {{ MONTH_LABELS[month - 1] }}
        </span>
        <!-- 有紀錄指示點 -->
        <div class="h-1 flex gap-0.5 mt-0.5">
          <div
            v-if="hasRecord(month)"
            class="w-1 h-1 rounded-full"
            :class="isMonthSelected(month) ? 'bg-white' : 'bg-indigo-400'"
          />
        </div>
      </button>
    </div>
  </div>
</template>

<style scoped>
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
</style>
