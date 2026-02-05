<script setup lang="ts">
import { computed } from 'vue'
// 移除 ArrowDown，因為不需要了
import { ArrowLeft, ArrowRight, Search, Calendar } from '@element-plus/icons-vue'
import type { ViewMode } from '@/composables/useWorkoutLog'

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

const displayDateRange = computed(() => {
  return `${props.dateRange.start} ~ ${props.dateRange.end}`
})

const handleDateChange = (type: 'start' | 'end', value: string) => {
  const newRange = { ...props.dateRange, [type]: value }
  emit('update:dateRange', newRange)
}
</script>

<template>
  <div class="space-y-6">
    <div class="text-center space-y-1">
      <h1 class="text-2xl md:text-3xl font-black text-gray-900 dark:text-white tracking-tight flex items-center justify-center gap-3">
        <span class="text-3xl md:text-4xl filter drop-shadow-md transform hover:scale-110 transition-transform cursor-default">🏋️</span>
        <span class="bg-clip-text text-transparent bg-gradient-to-br from-gray-800 to-gray-500 dark:from-white dark:to-gray-400">
          健身紀錄
        </span>
      </h1>
      <p class="text-[10px] md:text-xs text-indigo-500/80 dark:text-indigo-400 font-bold uppercase tracking-[0.2em]">
        No Pain, No Gain
      </p>
    </div>

    <div class="bg-white dark:bg-zinc-800 rounded-3xl p-3 shadow-sm border border-gray-100 dark:border-zinc-700/50 space-y-3">

      <div class="flex flex-col md:flex-row gap-3">
        <div class="flex-1 group relative">
          <div class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-indigo-500 transition-colors">
            <el-icon class="text-lg"><Search /></el-icon>
          </div>
          <input
            :value="keyword"
            @input="emit('update:keyword', ($event.target as HTMLInputElement).value)"
            @keyup.enter="emit('search')"
            type="text"
            placeholder="搜尋訓練紀錄..."
            class="w-full bg-gray-50 dark:bg-zinc-900/50 border-none rounded-2xl py-3 pl-10 pr-4 text-sm font-medium text-gray-700 dark:text-gray-200 placeholder-gray-400 outline-none ring-1 ring-transparent focus:ring-indigo-500/30 focus:bg-white dark:focus:bg-zinc-900 transition-all"
          />
        </div>

        <div class="bg-gray-100 dark:bg-zinc-900/80 p-1 rounded-2xl grid grid-cols-3 md:flex md:w-auto shrink-0 relative">
          <button
            v-for="mode in ['week', 'month', 'custom'] as const"
            :key="mode"
            @click="emit('update:viewMode', mode)"
            class="relative z-10 px-4 py-2 rounded-xl text-xs md:text-sm font-bold transition-all duration-300 flex items-center justify-center w-full md:w-auto"
            :class="
              viewMode === mode
                ? 'text-indigo-600 dark:text-indigo-400 bg-white dark:bg-zinc-700 shadow-sm md:shadow-md'
                : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
            "
          >
            {{ mode === 'week' ? '本週' : mode === 'month' ? '本月' : '自訂' }}
          </button>
        </div>
      </div>

      <div class="bg-gray-50 dark:bg-zinc-900/30 rounded-2xl p-2 border border-dashed border-gray-200 dark:border-zinc-700/50">

        <div
          v-if="viewMode !== 'custom'"
          class="flex items-center justify-between"
        >
          <button
            @click="emit('navigate', -1)"
            class="w-10 h-10 flex items-center justify-center rounded-xl text-gray-400 hover:text-indigo-600 hover:bg-white dark:hover:bg-zinc-800 hover:shadow-sm transition-all active:scale-95"
          >
            <el-icon><ArrowLeft /></el-icon>
          </button>

          <div class="flex flex-col items-center">
             <span class="text-xs text-gray-400 font-medium uppercase tracking-wider mb-0.5">Current Period</span>
             <span class="font-mono font-bold text-gray-700 dark:text-gray-200 text-sm md:text-base tracking-tight">
              {{ displayDateRange }}
            </span>
          </div>

          <button
            @click="emit('navigate', 1)"
            class="w-10 h-10 flex items-center justify-center rounded-xl text-gray-400 hover:text-indigo-600 hover:bg-white dark:hover:bg-zinc-800 hover:shadow-sm transition-all active:scale-95"
          >
            <el-icon><ArrowRight /></el-icon>
          </button>
        </div>

        <div v-else class="flex flex-col sm:flex-row items-center gap-2 p-1">

          <div class="relative w-full group h-[42px]">
            <div class="absolute inset-0 bg-white dark:bg-zinc-800 rounded-xl border-none ring-1 ring-gray-200 dark:ring-zinc-700 group-focus-within:ring-2 group-focus-within:ring-indigo-500/20 transition-all shadow-sm flex items-center justify-center pointer-events-none">
              <div class="absolute left-3 text-gray-400 group-focus-within:text-indigo-500 transition-colors flex items-center">
                <el-icon><Calendar /></el-icon>
              </div>
              <span class="text-sm font-bold text-gray-700 dark:text-gray-200 font-mono">
                {{ dateRange.start || '選擇日期' }}
              </span>
            </div>

            <input
              type="date"
              :value="dateRange.start"
              @input="handleDateChange('start', ($event.target as HTMLInputElement).value)"
              class="date-input-overlay absolute inset-0 w-full h-full z-10 cursor-pointer"
            />
          </div>

          <div class="text-gray-400 dark:text-zinc-600 font-bold text-lg px-2 shrink-0">
             ～
          </div>

          <div class="relative w-full group h-[42px]">
            <div class="absolute inset-0 bg-white dark:bg-zinc-800 rounded-xl border-none ring-1 ring-gray-200 dark:ring-zinc-700 group-focus-within:ring-2 group-focus-within:ring-indigo-500/20 transition-all shadow-sm flex items-center justify-center pointer-events-none">
              <div class="absolute left-3 text-gray-400 group-focus-within:text-indigo-500 transition-colors flex items-center">
                <el-icon><Calendar /></el-icon>
              </div>
              <span class="text-sm font-bold text-gray-700 dark:text-gray-200 font-mono">
                {{ dateRange.end || '選擇日期' }}
              </span>
            </div>

            <input
              type="date"
              :value="dateRange.end"
              @input="handleDateChange('end', ($event.target as HTMLInputElement).value)"
              class="date-input-overlay absolute inset-0 w-full h-full z-10 cursor-pointer"
            />
          </div>

        </div>

      </div>
    </div>
  </div>
</template>

<style scoped>
/* 隱藏 Input 內的原生文字與背景，但保留元件存在 */
.date-input-overlay {
  background: transparent;
  color: transparent;
  border: none;
  outline: none;
}

/* 關鍵：把原生的日曆圖標 (Picker Indicator) 放大到滿版 */
/* 這樣點擊任何地方，瀏覽器都知道你是點了「日曆按鈕」，視窗就會在正下方彈出 */
.date-input-overlay::-webkit-calendar-picker-indicator {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  opacity: 0; /* 讓圖標本身看不見，但它可以接收點擊 */
  cursor: pointer;
}
</style>
