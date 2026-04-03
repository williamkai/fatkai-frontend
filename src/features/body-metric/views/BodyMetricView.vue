<script setup lang="ts">
import { formatDateLocal } from '@/core/date'
import type { BodyMetricItem, CreateBodyMetricData } from '../types'
// ─── 狀態與 API (實例隔離) ────────────────────────────────────
const summaryCtx = useBodyMetric()
const historyCtx = useBodyMetric()

// ─── 頂部 Summary ────────────────────────────────────────────
const selectedDate = ref(formatDateLocal())

watch(
  selectedDate,
  async (val) => {
    summaryCtx.queryLatestParams.as_of_date = val
    await summaryCtx.fetchLatestBodyMetric()
  },
  { immediate: true },
)

// ─── 下方 圖表區塊 ───────────────────────────────────────────
const chartLoading = ref(false)
const currentChartRange = ref({ start: '', end: '' })

// 接收 Toolbar 傳來的日期範圍並更新資料
const handleChartRangeChange = async (range: { start: string; end: string }) => {
  chartLoading.value = true
  currentChartRange.value = range
  try {
    historyCtx.setDateRange(range.start, range.end)
    await historyCtx.fetchBodyMetrics()
    // 移除不必要的 chartItems.value = ...
  } finally {
    chartLoading.value = false
  }
}

// 直接依賴 historyCtx.items，資料更新時自動重新計算
const sortedChartItems = computed(() =>
  [...historyCtx.items.value].sort((a, b) => a.record_date.localeCompare(b.record_date)),
)
// ─── Dialog 表單 & 共同操作 ──────────────────────────────────
const isDialogVisible = ref(false)
const editingItem = ref<BodyMetricItem | null>(null)

const openDialog = (row?: BodyMetricItem) => {
  editingItem.value = row || null
  isDialogVisible.value = true
}

const handleSubmit = async (data: CreateBodyMetricData) => {
  const ok = editingItem.value
    ? await historyCtx.updateMetric(editingItem.value.id, data)
    : await historyCtx.createMetric(data)

  if (ok) {
    isDialogVisible.value = false
    // 送出成功後，雙邊同步刷新
    await Promise.all([summaryCtx.fetchBodyMetrics(), historyCtx.fetchBodyMetrics()])
  }
}

// 封裝刪除邏輯以確保兩邊狀態同步
const handleDelete = async (id: number) => {
  await historyCtx.deleteMetric(id)
  await summaryCtx.fetchBodyMetrics()
}
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6 pb-24">
    <PageHeader
      title="身體數據"
      subtitle="用數據記錄自己的改變"
      icon="📊"
      theme="green"
      layout="center"
    />

    <BodyMetricSummary
      v-model="selectedDate"
      :current="summaryCtx.latestItem.value"
      :loading="summaryCtx.loading.value"
    />

    <BodyMetricHistoryBoard
      :items="sortedChartItems.slice().reverse()"
      :loading="chartLoading"
      :current-chart-range="currentChartRange"
      @range-change="handleChartRangeChange"
      @create="openDialog()"
      @edit="openDialog"
      @delete="handleDelete"
    />

    <BodyMetricFormDialog
      v-model="isDialogVisible"
      :edit-data="editingItem"
      :default-date="selectedDate"
      @submit="handleSubmit"
    />
    <button
      @click="openDialog()"
      class="fixed bottom-6 right-4 z-50 w-14 h-14 flex items-center justify-center rounded-full active:scale-95 transition-all duration-300 bg-white/20 dark:bg-zinc-900/20 backdrop-blur-md border border-white/40 dark:border-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.15)] text-gray-700 dark:text-gray-200 hover:bg-white/30 dark:hover:bg-zinc-900/30 hover:shadow-[0_10px_40px_rgba(0,0,0,0.2)]"
    >
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
