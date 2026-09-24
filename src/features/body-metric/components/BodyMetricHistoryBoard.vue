<script setup lang="ts">
import { SystemModuleCode } from '@/core/types'
import type { BodyMetricListEntry } from '../types'
import BodyMetricChartToolbar from './BodyMetricChartToolbar.vue'
import BodyMetricTrendChart from './BodyMetricTrendChart.vue'

const props = defineProps<{
  entries: BodyMetricListEntry[]
  loading: boolean
  currentChartRange: { start: string; end: string }
  isRangeIncomplete?: boolean
  isOnline: boolean
  isSyncing: boolean
  pendingCount: number
}>()

const emit = defineEmits<{
  (e: 'range-change', range: { start: string; end: string }): void
  (e: 'create'): void
  (e: 'edit', entry: BodyMetricListEntry): void
  (e: 'delete', entry: BodyMetricListEntry): void
  (e: 'retry-blocked', clientUuid: string): void
  (e: 'sync-now'): void
}>()

const syncSettingsStore = useSyncSettingsStore()
const syncEnabled = computed(() => syncSettingsStore.isSyncEnabled(SystemModuleCode.BODY_METRIC))
const canSyncNow = computed(
  () => props.isOnline && syncEnabled.value && !props.isSyncing && props.pendingCount > 0,
)

/** 待同步刪除的紀錄只在列表顯示（帶標籤），趨勢圖不畫 */
const chartItems = computed(() =>
  props.entries.filter((entry) => entry.syncStatus !== 'pending_delete').map((entry) => entry.item),
)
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
      v-if="pendingCount > 0"
      class="mx-4 mt-3 md:mx-5 flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-xs text-gray-600 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-gray-300"
    >
      <span>{{ isOnline ? '' : '（離線）' }}待同步 {{ pendingCount }} 筆</span>
      <button
        type="button"
        :disabled="!canSyncNow"
        class="font-bold text-emerald-600 dark:text-emerald-400 disabled:text-gray-300 dark:disabled:text-zinc-600 disabled:cursor-not-allowed"
        @click="emit('sync-now')"
      >
        {{ isSyncing ? '同步中…' : '立即同步' }}
      </button>
    </div>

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

      <div v-else-if="entries.length === 0" class="h-48">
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
        <BodyMetricTrendChart :items="chartItems" :date-range="currentChartRange" />
        <BodyMetricHistoryList
          :entries="entries"
          @edit="(entry) => emit('edit', entry)"
          @delete="(entry) => emit('delete', entry)"
          @retry-blocked="(clientUuid) => emit('retry-blocked', clientUuid)"
        />
      </div>
    </div>
  </div>
</template>
