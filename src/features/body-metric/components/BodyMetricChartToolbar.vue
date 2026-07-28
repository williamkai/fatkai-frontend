<script setup lang="ts">
import { clampYmdRangeOnChange, formatDateLocal } from '@/core/utils/date'
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import type { ViewMode } from '../types'

const emit = defineEmits<{
  (e: 'range-change', range: { start: string; end: string }): void
}>()

// ─── 內部狀態管理 ──────────────────────────────────────────
const viewMode = ref<ViewMode>('month')
const chartAnchorDate = ref(new Date())

const customRange = ref({
  start: formatDateLocal(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)),
  end: formatDateLocal(),
})

// ─── 日期計算邏輯 ──────────────────────────────────────────
const chartDateRange = computed(() => {
  const anchor = chartAnchorDate.value
  if (viewMode.value === 'week') {
    const start = new Date(anchor)
    const day = start.getDay()
    const diff = start.getDate() - day + (day === 0 ? -6 : 1)
    start.setDate(diff)
    const end = new Date(start)
    end.setDate(start.getDate() + 6)
    return { start: formatDateLocal(start), end: formatDateLocal(end) }
  }
  if (viewMode.value === 'month') {
    const year = anchor.getFullYear()
    const month = anchor.getMonth()
    const start = new Date(year, month, 1)
    const end = new Date(year, month + 1, 0)
    return { start: formatDateLocal(start), end: formatDateLocal(end) }
  }
  return customRange.value
})

const chartRangeLabel = computed(() => {
  const anchor = chartAnchorDate.value
  if (viewMode.value === 'week') {
    const { start, end } = chartDateRange.value
    return `${start} ~ ${end}`
  }
  if (viewMode.value === 'month') {
    return `${anchor.getFullYear()} 年 ${anchor.getMonth() + 1} 月`
  }
  return `${customRange.value.start} ~ ${customRange.value.end}`
})

const navigateChart = (dir: -1 | 1) => {
  const d = new Date(chartAnchorDate.value)
  if (viewMode.value === 'week') d.setDate(d.getDate() + dir * 7)
  else if (viewMode.value === 'month') d.setMonth(d.getMonth() + dir)
  chartAnchorDate.value = d
}

const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

const handleCustomDateChange = (type: 'start' | 'end', value: string) => {
  customRange.value = clampYmdRangeOnChange(customRange.value, type, value)
  triggerSearch()
}

// ─── 觸發查詢事件 ──────────────────────────────────────────
const triggerSearch = () => {
  const range = viewMode.value === 'custom' ? customRange.value : chartDateRange.value
  emit('range-change', range)
}

// 當模式或基準日改變時，自動觸發查詢（含切換至自訂模式）
watch(
  [viewMode, chartAnchorDate],
  () => {
    triggerSearch()
  },
  { immediate: true },
)
</script>

<template>
  <div class="space-y-3">
    <div
      class="bg-white/80 dark:bg-zinc-800/80 backdrop-blur-md rounded-4xl p-2 shadow-sm border border-gray-100 dark:border-zinc-700/50"
    >
      <div class="flex flex-col md:flex-row gap-2 justify-center md:justify-center">
        <div class="bg-gray-100 dark:bg-zinc-900/80 p-1 rounded-2xl flex md:w-auto shrink-0 w-full">
          <button
            v-for="mode in ['week', 'month', 'custom'] as const"
            :key="mode"
            type="button"
            @click="viewMode = mode"
            class="flex-1 md:flex-none px-5 py-2 rounded-xl text-xs md:text-sm font-bold transition-all duration-300"
            :class="
              viewMode === mode
                ? 'text-emerald-600 dark:text-emerald-400 bg-white dark:bg-zinc-700 shadow-md scale-[1.02]'
                : 'text-gray-400 hover:text-gray-500 dark:hover:text-gray-300'
            "
          >
            {{ mode === 'week' ? '本週' : mode === 'month' ? '本月' : '自訂' }}
          </button>
        </div>
      </div>

      <div
        class="mt-2 mx-auto max-w-md bg-gray-50/50 dark:bg-zinc-900/30 rounded-[20px] p-1.5 border border-dashed border-gray-200 dark:border-zinc-700/50"
      >
        <div v-if="viewMode !== 'custom'" class="flex items-center justify-between">
          <button
            type="button"
            aria-label="上一個日期區間"
            @click="navigateChart(-1)"
            class="w-10 h-10 flex items-center justify-center rounded-xl bg-white dark:bg-zinc-800 text-gray-400 hover:text-emerald-600 shadow-sm active:scale-95 transition-all"
          >
            <el-icon><i-ep-arrow-left /></el-icon>
          </button>

          <div class="flex flex-col items-center">
            <span class="text-[9px] text-gray-400 font-black uppercase tracking-[0.2em] mb-0.5"
              >Time Range</span
            >
            <span class="font-mono font-black text-gray-700 dark:text-gray-300 text-xs md:text-sm">
              {{ chartRangeLabel }}
            </span>
          </div>

          <button
            type="button"
            aria-label="下一個日期區間"
            @click="navigateChart(1)"
            class="w-10 h-10 flex items-center justify-center rounded-xl bg-white dark:bg-zinc-800 text-gray-400 hover:text-emerald-600 shadow-sm active:scale-95 transition-all"
          >
            <el-icon><i-ep-arrow-right /></el-icon>
          </button>
        </div>

        <div v-else class="flex items-center gap-2 p-1">
          <div class="relative flex-1 group h-10">
            <div
              aria-hidden="true"
              class="absolute inset-0 bg-white dark:bg-zinc-800 rounded-xl ring-1 ring-gray-200 dark:ring-zinc-700 flex items-center justify-center px-2 gap-1.5 pointer-events-none"
            >
              <el-icon class="text-gray-400 shrink-0"><i-ep-calendar /></el-icon>
              <span
                class="text-[11px] sm:text-xs font-bold text-gray-700 dark:text-gray-200 font-mono summary-date-picker-label"
                >{{ customRange.start || '開始日期' }}</span
              >
            </div>
            <el-date-picker
              :model-value="customRange.start"
              aria-label="圖表開始日期"
              type="date"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              :clearable="false"
              :editable="false"
              :placement="pickerPlacement"
              :teleported="true"
              :popper-options="pickerPopperOptions"
              class="summary-date-picker-trigger"
              @update:model-value="handleCustomDateChange('start', String($event ?? ''))"
            />
          </div>

          <div class="text-gray-300 font-bold">~</div>

          <div class="relative flex-1 group h-10">
            <div
              aria-hidden="true"
              class="absolute inset-0 bg-white dark:bg-zinc-800 rounded-xl ring-1 ring-gray-200 dark:ring-zinc-700 flex items-center justify-center px-2 gap-1.5 pointer-events-none"
            >
              <el-icon class="text-gray-400 shrink-0"><i-ep-calendar /></el-icon>
              <span
                class="text-[11px] sm:text-xs font-bold text-gray-700 dark:text-gray-200 font-mono summary-date-picker-label"
                >{{ customRange.end || '結束日期' }}</span
              >
            </div>
            <el-date-picker
              :model-value="customRange.end"
              aria-label="圖表結束日期"
              type="date"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              :clearable="false"
              :editable="false"
              :placement="pickerPlacement"
              :teleported="true"
              :popper-options="pickerPopperOptions"
              class="summary-date-picker-trigger"
              @update:model-value="handleCustomDateChange('end', String($event ?? ''))"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
