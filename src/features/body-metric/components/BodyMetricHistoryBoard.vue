<script setup lang="ts">
import type { BodyMetricItem } from '../types'
import BodyMetricChartToolbar from './BodyMetricChartToolbar.vue'
import BodyMetricTrendChart from './BodyMetricTrendChart.vue'

defineProps<{
  items: BodyMetricItem[]
  loading: boolean
  currentChartRange: { start: string; end: string }
  isRangeIncomplete?: boolean
}>()

const emit = defineEmits<{
  (e: 'range-change', range: { start: string; end: string }): void
  (e: 'create'): void
  (e: 'edit', item: BodyMetricItem): void
  (e: 'delete', id: number): void
}>()

function onEditItem(item: BodyMetricItem) {
  emit('edit', item)
}

function onDeleteItem(item: BodyMetricItem) {
  emit('delete', item.id)
}
</script>

<template>
  <div
    class="h-150 bg-white dark:bg-zinc-800 rounded-3xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col"
  >
    <BodyMetricChartToolbar
      @range-change="(r) => emit('range-change', r)"
      @create="emit('create')"
    />

    <div
      v-if="isRangeIncomplete"
      class="mx-4 mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200 md:mx-5"
    >
      此區間超過可載入上限，僅顯示部分紀錄，圖表／列表可能不完整，請縮小日期範圍。
    </div>

    <div class="p-4 md:p-5 flex-1 overflow-y-auto custom-scrollbar">
      <div v-if="loading" class="h-48 flex items-center justify-center">
        <div
          class="animate-spin h-6 w-6 border-4 border-emerald-500 border-t-transparent rounded-full"
        />
      </div>

      <div v-else-if="items.length === 0" class="h-48">
        <BaseEmptyState
          icon="📉"
          title="這段期間沒有紀錄"
          description="從今天開始記錄體重與體脂，追蹤自己的變化"
          action-label="新增第一筆"
          theme="indigo"
          @action="emit('create')"
        />
      </div>

      <div v-else class="space-y-4">
        <BodyMetricTrendChart :items="items" :date-range="currentChartRange" />
        <BodyMetricHistoryList :items="items" @edit="onEditItem" @delete="onDeleteItem" />
      </div>
    </div>
  </div>
</template>
