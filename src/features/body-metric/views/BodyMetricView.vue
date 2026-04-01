<script setup lang="ts">
import { ref, computed, watch } from 'vue'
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
    summaryCtx.queryParams.start_date = val
    summaryCtx.queryParams.end_date = val
    await summaryCtx.fetchBodyMetrics()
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
  // deleteMetric 內部已經重新 fetch 了 historyCtx，這裡我們補上 summaryCtx 的更新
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
      :current="summaryCtx.items.value[0] || null"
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
      @submit="handleSubmit"
    />
  </div>
</template>
