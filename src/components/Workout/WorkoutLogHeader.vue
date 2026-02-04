<script setup lang="ts">
import { computed } from 'vue'
import { ArrowLeft, ArrowRight, Search } from '@element-plus/icons-vue'
import type { ViewMode } from '@/composables/useWorkoutLog'

const props = defineProps<{
  viewMode: ViewMode
  anchorDate: Date
  dateRange: { start: string; end: string }
  keyword: string
}>()

const emit = defineEmits<{
  (e: 'update:viewMode', val: ViewMode): void
  (e: 'update:keyword', val: string): void
  (e: 'navigate', dir: -1 | 1): void
  (e: 'search'): void // 手動觸發搜尋
}>()

// 顯示目前的日期區間文字
const displayDateRange = computed(() => {
  if (props.viewMode === 'search') return '關鍵字搜尋'
  const start = props.dateRange.start
  const end = props.dateRange.end
  return `${start} ~ ${end}`
})
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h1
          class="text-2xl font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-2"
        >
          <span class="text-3xl">🏋️</span> 健身紀錄
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 font-bold mt-1">No Pain, No Gain.</p>
      </div>

      <div class="bg-gray-100 dark:bg-zinc-800 p-1 rounded-xl flex gap-1">
        <button
          v-for="mode in ['week', 'month', 'search'] as const"
          :key="mode"
          @click="emit('update:viewMode', mode)"
          class="px-4 py-1.5 rounded-lg text-xs font-bold transition-all"
          :class="
            viewMode === mode
              ? 'bg-white dark:bg-zinc-700 text-indigo-600 shadow-sm'
              : 'text-gray-400 hover:text-gray-600'
          "
        >
          {{ mode === 'week' ? '本週' : mode === 'month' ? '本月' : '搜尋' }}
        </button>
      </div>
    </div>

    <div
      class="bg-white dark:bg-zinc-800 p-2 rounded-2xl border border-gray-100 dark:border-zinc-700 flex flex-col md:flex-row gap-2"
    >
      <div
        v-if="viewMode !== 'search'"
        class="flex items-center justify-between md:justify-start bg-gray-50 dark:bg-zinc-900/50 rounded-xl p-1 flex-1"
      >
        <button
          @click="emit('navigate', -1)"
          class="p-2 hover:bg-white dark:hover:bg-zinc-700 rounded-lg text-gray-500 transition-all shadow-sm"
        >
          <el-icon><ArrowLeft /></el-icon>
        </button>

        <span
          class="flex-1 text-center font-bold text-gray-700 dark:text-gray-200 text-sm font-mono"
        >
          {{ displayDateRange }}
        </span>

        <button
          @click="emit('navigate', 1)"
          class="p-2 hover:bg-white dark:hover:bg-zinc-700 rounded-lg text-gray-500 transition-all shadow-sm"
        >
          <el-icon><ArrowRight /></el-icon>
        </button>
      </div>

      <div
        v-else
        class="flex-1 flex items-center bg-gray-50 dark:bg-zinc-900/50 rounded-xl px-3 border border-transparent focus-within:border-indigo-500 transition-all"
      >
        <el-icon class="text-gray-400 mr-2"><Search /></el-icon>
        <input
          :value="keyword"
          @input="emit('update:keyword', ($event.target as HTMLInputElement).value)"
          @keyup.enter="emit('search')"
          type="text"
          placeholder="輸入訓練名稱 (如: 胸、背)..."
          class="bg-transparent border-none outline-none text-sm w-full py-2.5 text-gray-700 dark:text-white"
        />
      </div>
    </div>
  </div>
</template>
