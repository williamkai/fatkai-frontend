<script setup lang="ts">
import { ArrowLeft, ArrowRight, Calendar, Close, Search } from '@element-plus/icons-vue'
import { computed, watch } from 'vue'
import type { ViewMode } from '../composables/useWorkoutLog'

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

// --- 1. 自動搜尋邏輯 (Debounce) ---
let searchTimeout: ReturnType<typeof setTimeout>

// 監聽關鍵字變動
watch(
  () => props.keyword,
  () => {
    clearTimeout(searchTimeout)
    searchTimeout = setTimeout(() => {
      emit('search')
    }, 500)
  },
)

// 監聽模式切換，切換後通常需要立即更新
watch(
  () => props.viewMode,
  () => {
    emit('search')
  },
)

const displayDateRange = computed(() => {
  return `${props.dateRange.start} ~ ${props.dateRange.end}`
})

const handleDateChange = (type: 'start' | 'end', value: string) => {
  let { start, end } = props.dateRange
  if (type === 'start') start = value
  if (type === 'end') end = value

  // 自動修正：如果開始日期大於結束日期，則同步
  if (start && end && start > end) {
    if (type === 'start') end = start
    else start = end
  }

  emit('update:dateRange', { start, end })
  emit('search')
}

const clearKeyword = () => {
  emit('update:keyword', '')
}
</script>

<template>
  <div class="space-y-3">
    <div
      class="bg-white/80 dark:bg-zinc-800/80 backdrop-blur-md rounded-[32px] p-2 shadow-sm border border-gray-100 dark:border-zinc-700/50"
    >
      <div class="flex flex-col md:flex-row gap-2">
        <div class="flex-1 group relative">
          <div
            class="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-indigo-500 transition-colors"
          >
            <el-icon class="text-lg"><Search /></el-icon>
          </div>

          <input
            :value="keyword"
            @input="emit('update:keyword', ($event.target as HTMLInputElement).value)"
            @keyup.enter="emit('search')"
            type="text"
            placeholder="關鍵字搜尋紀錄..."
            class="w-full bg-gray-50/50 dark:bg-zinc-900/50 border-none rounded-2xl py-3 pl-11 pr-10 text-sm font-bold text-gray-700 dark:text-gray-200 placeholder-gray-400 outline-none ring-1 ring-transparent focus:ring-indigo-500/20 focus:bg-white dark:focus:bg-zinc-900 transition-all"
          />

          <button
            v-if="keyword"
            @click="clearKeyword"
            class="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full bg-gray-200 dark:bg-zinc-700 text-gray-500 hover:text-red-500 transition-colors"
          >
            <el-icon><Close /></el-icon>
          </button>
        </div>

        <div class="bg-gray-100 dark:bg-zinc-900/80 p-1 rounded-2xl flex md:w-auto shrink-0">
          <button
            v-for="mode in ['week', 'month', 'custom'] as const"
            :key="mode"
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
            @click="emit('navigate', -1)"
            class="w-10 h-10 flex items-center justify-center rounded-xl bg-white dark:bg-zinc-800 text-gray-400 hover:text-indigo-600 shadow-sm active:scale-95 transition-all"
          >
            <el-icon><ArrowLeft /></el-icon>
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
            @click="emit('navigate', 1)"
            class="w-10 h-10 flex items-center justify-center rounded-xl bg-white dark:bg-zinc-800 text-gray-400 hover:text-indigo-600 shadow-sm active:scale-95 transition-all"
          >
            <el-icon><ArrowRight /></el-icon>
          </button>
        </div>

        <div v-else class="flex items-center gap-2 p-1">
          <div class="relative flex-1 group h-[40px]">
            <div
              class="absolute inset-0 bg-white dark:bg-zinc-800 rounded-xl ring-1 ring-gray-200 dark:ring-zinc-700 flex items-center justify-center px-3 gap-2"
            >
              <el-icon class="text-gray-400"><Calendar /></el-icon>
              <span class="text-xs font-bold text-gray-700 dark:text-gray-200 font-mono">{{
                dateRange.start || '開始日期'
              }}</span>
            </div>
            <input
              type="date"
              :value="dateRange.start"
              @input="handleDateChange('start', ($event.target as HTMLInputElement).value)"
              class="date-input-overlay absolute inset-0 w-full h-full z-10 opacity-0 cursor-pointer"
            />
          </div>

          <div class="text-gray-300 font-bold">~</div>

          <div class="relative flex-1 group h-[40px]">
            <div
              class="absolute inset-0 bg-white dark:bg-zinc-800 rounded-xl ring-1 ring-gray-200 dark:ring-zinc-700 flex items-center justify-center px-3 gap-2"
            >
              <el-icon class="text-gray-400"><Calendar /></el-icon>
              <span class="text-xs font-bold text-gray-700 dark:text-gray-200 font-mono">{{
                dateRange.end || '結束日期'
              }}</span>
            </div>
            <input
              type="date"
              :value="dateRange.end"
              @input="handleDateChange('end', ($event.target as HTMLInputElement).value)"
              class="date-input-overlay absolute inset-0 w-full h-full z-10 opacity-0 cursor-pointer"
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

/* 讓原生日期選取器覆蓋在自訂標籤上 */
.date-input-overlay::-webkit-calendar-picker-indicator {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  cursor: pointer;
}
</style>
