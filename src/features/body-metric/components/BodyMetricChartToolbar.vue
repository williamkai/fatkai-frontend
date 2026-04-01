<script setup lang="ts">
import { formatDateLocal } from '@/core/date'
import type { ViewMode } from '../types'

const emit = defineEmits<{
  (e: 'range-change', range: { start: string; end: string }): void
  (e: 'create'): void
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

// ─── 觸發查詢事件 ──────────────────────────────────────────
const triggerSearch = () => {
  const range = viewMode.value === 'custom' ? customRange.value : chartDateRange.value
  emit('range-change', range)
}

// 當模式或基準日改變時，自動觸發查詢 (自訂模式除外)
watch(
  [viewMode, chartAnchorDate],
  () => {
    if (viewMode.value !== 'custom') triggerSearch()
  },
  { immediate: true },
)
</script>

<template>
  <div
    class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 md:p-5 border-b border-gray-100 dark:border-zinc-700"
  >
    <div class="flex items-center gap-2">
      <div class="bg-gray-100 dark:bg-zinc-900/80 p-1 rounded-2xl flex shrink-0">
        <button
          v-for="mode in ['week', 'month', 'custom'] as ViewMode[]"
          :key="mode"
          @click="viewMode = mode"
          class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
          :class="
            viewMode === mode
              ? 'bg-white dark:bg-zinc-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
              : 'text-gray-500 dark:text-gray-400 hover:text-gray-700'
          "
        >
          {{ mode === 'week' ? '週' : mode === 'month' ? '月' : '自訂' }}
        </button>
      </div>

      <div
        v-if="viewMode !== 'custom'"
        class="flex items-center gap-1 bg-gray-50 dark:bg-zinc-900/50 rounded-xl p-1 border border-gray-100 dark:border-zinc-700"
      >
        <button
          @click="navigateChart(-1)"
          class="p-1.5 hover:bg-white dark:hover:bg-zinc-700 rounded-lg transition-colors text-gray-500"
        >
          <el-icon><i-ep-arrow-left /></el-icon>
        </button>
        <span
          class="text-xs font-bold text-gray-700 dark:text-gray-300 px-2 min-w-[120px] text-center"
        >
          {{ chartRangeLabel }}
        </span>
        <button
          @click="navigateChart(1)"
          class="p-1.5 hover:bg-white dark:hover:bg-zinc-700 rounded-lg transition-colors text-gray-500"
        >
          <el-icon><i-ep-arrow-right /></el-icon>
        </button>
      </div>

      <div v-else class="flex items-center gap-2">
        <input
          type="date"
          v-model="customRange.start"
          class="text-xs font-bold bg-gray-50 border border-gray-100 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500/30"
        />
        <span class="text-xs text-gray-400">~</span>
        <input
          type="date"
          v-model="customRange.end"
          class="text-xs font-bold bg-gray-50 border border-gray-100 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500/30"
        />
        <button
          @click="triggerSearch"
          class="px-3 py-2 text-xs font-bold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors"
        >
          查詢
        </button>
      </div>
    </div>

    <button
      @click="emit('create')"
      class="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white text-sm font-bold rounded-xl hover:bg-emerald-700 shadow-lg shadow-emerald-500/20 active:scale-95 shrink-0"
    >
      <el-icon><i-ep-plus /></el-icon>
      新增紀錄
    </button>
  </div>
</template>
