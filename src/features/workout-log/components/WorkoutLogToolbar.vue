<script setup lang="ts">
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import { clampYmdRangeOnChange } from '@/core/utils/date'
import type { ViewMode } from '../types'

interface Props {
  viewMode: ViewMode | 'custom'
  anchorDate: Date
  dateRange: { start: string; end: string }
  keyword: string
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'update:viewMode', val: ViewMode | 'custom'): void
  (e: 'update:keyword', val: string): void
  (e: 'update:dateRange', val: { start: string; end: string }): void
  (e: 'navigate', dir: -1 | 1): void
  (e: 'search'): void
}>()

const { schedule, cancel } = useDebouncedCallback(() => {
  emit('search')
})

watch(
  () => props.keyword,
  () => {
    schedule()
  },
)

/** Enter：取消 pending debounce，避免稍後再打一次 search */
const handleSearchImmediate = (): void => {
  cancel()
  emit('search')
}

// 注意：勿在 viewMode 變更時 emit('search')，useWorkoutLog 已 watch viewMode/anchorDate 並 fetch，否則會重複打 list API

const displayDateRange = computed(() => {
  return `${props.dateRange.start} ~ ${props.dateRange.end}`
})

const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

const handleDateChange = (type: 'start' | 'end', value: string): void => {
  emit('update:dateRange', clampYmdRangeOnChange(props.dateRange, type, value))
}

const clearKeyword = (): void => {
  emit('update:keyword', '')
}
</script>

<template>
  <div class="space-y-3">
    <div
      class="bg-white/80 dark:bg-zinc-800/80 backdrop-blur-md rounded-4xl p-2 shadow-sm border border-gray-100 dark:border-zinc-700/50"
    >
      <div class="flex flex-col md:flex-row gap-2">
        <div class="flex-1 group relative">
          <div
            class="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-indigo-500 transition-colors"
          >
            <el-icon class="text-lg"><i-ep-search /></el-icon>
          </div>

          <input
            :value="keyword"
            aria-label="搜尋訓練紀錄"
            @input="emit('update:keyword', ($event.target as HTMLInputElement).value)"
            @keyup.enter="handleSearchImmediate"
            type="text"
            placeholder="關鍵字搜尋紀錄..."
            class="w-full bg-gray-50/50 dark:bg-zinc-900/50 border-none rounded-2xl py-3 pl-11 pr-10 text-sm font-bold text-gray-700 dark:text-gray-200 placeholder-gray-400 outline-none ring-1 ring-transparent focus:ring-indigo-500/20 focus:bg-white dark:focus:bg-zinc-900 transition-all"
          />

          <button
            v-if="keyword"
            type="button"
            aria-label="清除訓練搜尋"
            @click="clearKeyword"
            class="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full bg-gray-200 dark:bg-zinc-700 text-gray-500 hover:text-red-500 transition-colors"
          >
            <el-icon><i-ep-close /></el-icon>
          </button>
        </div>

        <div class="bg-gray-100 dark:bg-zinc-900/80 p-1 rounded-2xl flex md:w-auto shrink-0">
          <button
            v-for="mode in ['week', 'month', 'custom'] as const"
            :key="mode"
            type="button"
            :aria-pressed="viewMode === mode"
            @click="emit('update:viewMode', mode)"
            class="flex-1 md:flex-none px-5 py-2 rounded-xl text-xs md:text-sm font-bold transition-all duration-300"
            :class="
              viewMode === mode
                ? 'text-indigo-600 dark:text-indigo-400 bg-white dark:bg-zinc-700 shadow-md scale-[1.02]'
                : 'text-gray-400 hover:text-gray-500 dark:hover:text-gray-300'
            "
          >
            {{ mode === 'week' ? '本週' : mode === 'month' ? '本月' : '自訂' }}
          </button>
        </div>
      </div>

      <div
        class="mt-2 bg-gray-50/50 dark:bg-zinc-900/30 rounded-[20px] p-1.5 border border-dashed border-gray-200 dark:border-zinc-700/50"
      >
        <div v-if="viewMode !== 'custom'" class="flex items-center justify-between">
          <button
            type="button"
            aria-label="上一個訓練日期區間"
            @click="emit('navigate', -1)"
            class="w-10 h-10 flex items-center justify-center rounded-xl bg-white dark:bg-zinc-800 text-gray-400 hover:text-indigo-600 shadow-sm active:scale-95 transition-all"
          >
            <el-icon><i-ep-arrow-left /></el-icon>
          </button>

          <div class="flex flex-col items-center">
            <span class="text-[9px] text-gray-400 font-black uppercase tracking-[0.2em] mb-0.5"
              >Time Range</span
            >
            <span class="font-mono font-black text-gray-700 dark:text-gray-300 text-xs md:text-sm">
              {{ displayDateRange }}
            </span>
          </div>

          <button
            type="button"
            aria-label="下一個訓練日期區間"
            @click="emit('navigate', 1)"
            class="w-10 h-10 flex items-center justify-center rounded-xl bg-white dark:bg-zinc-800 text-gray-400 hover:text-indigo-600 shadow-sm active:scale-95 transition-all"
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
                >{{ dateRange.start || '開始日期' }}</span
              >
            </div>
            <el-date-picker
              :model-value="dateRange.start"
              aria-label="訓練開始日期"
              type="date"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              :clearable="false"
              :editable="false"
              :placement="pickerPlacement"
              :teleported="true"
              :popper-options="pickerPopperOptions"
              class="summary-date-picker-trigger"
              @update:model-value="handleDateChange('start', String($event ?? ''))"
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
                >{{ dateRange.end || '結束日期' }}</span
              >
            </div>
            <el-date-picker
              :model-value="dateRange.end"
              aria-label="訓練結束日期"
              type="date"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              :clearable="false"
              :editable="false"
              :placement="pickerPlacement"
              :teleported="true"
              :popper-options="pickerPopperOptions"
              class="summary-date-picker-trigger"
              @update:model-value="handleDateChange('end', String($event ?? ''))"
            />
          </div>
        </div>
      </div>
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
