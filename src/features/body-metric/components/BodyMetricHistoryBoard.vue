<script setup lang="ts">
import type { BodyMetricItem } from '../types'
import BodyMetricChartToolbar from './BodyMetricChartToolbar.vue'
import BodyMetricTrendChart from './BodyMetricTrendChart.vue'
import BodyMetricHistoryList from './BodyMetricHistoryList.vue'

defineProps<{
  items: BodyMetricItem[]
  loading: boolean
  currentChartRange: { start: string; end: string }
}>()

const emit = defineEmits<{
  (e: 'range-change', range: { start: string; end: string }): void
  (e: 'create'): void
  (e: 'edit', item: BodyMetricItem): void
  (e: 'delete', id: number): void
}>()
</script>

<template>
  <div
    class="h-[600px] bg-white dark:bg-zinc-800 rounded-3xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col"
  >
    <BodyMetricChartToolbar
      @range-change="(r) => emit('range-change', r)"
      @create="emit('create')"
    />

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

        <BodyMetricHistoryList
          :items="items"
          @edit="(item) => emit('edit', item)"
          @delete="(item) => emit('delete', item.id)"
        />
      </div>
    </div>
  </div>
</template>
