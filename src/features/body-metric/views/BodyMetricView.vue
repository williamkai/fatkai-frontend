<script setup lang="ts">
import { formatDateLocal } from '@/core/date'
import type { BodyMetricItem, CreateBodyMetricData } from '../types'
import BodyMetricSummary from '../components/BodyMetricSummary.vue'
import BodyMetricFormDialog from '../components/BodyMetricFormDialog.vue'

// ─── Composable ───────────────────────────────────────────────
const {
  loading,
  items,
  total,
  queryParams,
  fetchBodyMetrics,
  createMetric,
  updateMetric,
  deleteMetric,
  setDateRange,
} = useBodyMetric()

// ─── Summary 的日期 (單日) ────────────────────────────────────
const selectedDate = ref(formatDateLocal())

watch(
  selectedDate,
  async (val) => {
    queryParams.start_date = val
    queryParams.end_date = val
    await fetchBodyMetrics()
  },
  { immediate: true },
)

// ─── 圖表區的日期區間（獨立於 summary）────────────────────────
type ViewMode = 'week' | 'month' | 'custom'
const viewMode = ref<ViewMode>('month')
const chartAnchorDate = ref(new Date())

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
  // custom: 直接用 customRange
  return customRange.value
})

const customRange = ref({
  start: formatDateLocal(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)),
  end: formatDateLocal(),
})

// 圖表區資料（跨日期範圍）
const chartItems = ref<BodyMetricItem[]>([])
const chartLoading = ref(false)

const fetchChartData = async () => {
  chartLoading.value = true
  try {
    const range = viewMode.value === 'custom' ? customRange.value : chartDateRange.value
    setDateRange(range.start, range.end)
    await fetchBodyMetrics()
    chartItems.value = [...items.value]
  } finally {
    chartLoading.value = false
  }
}

watch(
  [viewMode, chartAnchorDate],
  () => {
    if (viewMode.value !== 'custom') fetchChartData()
  },
  { immediate: true },
)

const navigateChart = (dir: -1 | 1) => {
  const d = new Date(chartAnchorDate.value)
  if (viewMode.value === 'week') d.setDate(d.getDate() + dir * 7)
  else if (viewMode.value === 'month') d.setMonth(d.getMonth() + dir)
  chartAnchorDate.value = d
}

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

// ─── Dialog ───────────────────────────────────────────────────
const isDialogVisible = ref(false)
const editingItem = ref<BodyMetricItem | null>(null)

const handleCreateClick = () => {
  editingItem.value = null
  isDialogVisible.value = true
}

const handleEditClick = (row: BodyMetricItem) => {
  editingItem.value = row
  isDialogVisible.value = true
}

const handleSubmit = async (data: CreateBodyMetricData) => {
  let ok = false
  if (editingItem.value) {
    ok = await updateMetric(editingItem.value.id, data)
  } else {
    ok = await createMetric(data)
  }
  if (ok) {
    isDialogVisible.value = false
    editingItem.value = null
    // 同步更新圖表區資料
    fetchChartData()
  }
}

const handleDelete = (row: BodyMetricItem) => {
  deleteMetric(row.id)
}

// ─── 圖表資料整理（供未來接圖表 lib 用）────────────────────────
// chartItems 按日期排序後，即可直接餵給 echarts / chart.js
const sortedChartItems = computed(() =>
  [...chartItems.value].sort((a, b) => a.record_date.localeCompare(b.record_date)),
)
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

    <!-- 上方：單日 Summary（日期切換 + 當日數值） -->
    <BodyMetricSummary v-model="selectedDate" :current="items[0] || null" :loading="loading" />

    <!-- 下方：歷史趨勢區 -->
    <div
      class="h-[600px] bg-white dark:bg-zinc-800 rounded-3xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden"
    >
      <!-- Toolbar -->
      <div
        class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 md:p-5 border-b border-gray-100 dark:border-zinc-700"
      >
        <div class="flex items-center gap-2">
          <!-- 週/月/自訂 切換 -->
          <div class="bg-gray-100 dark:bg-zinc-900/80 p-1 rounded-2xl flex shrink-0">
            <button
              v-for="mode in ['week', 'month', 'custom'] as ViewMode[]"
              :key="mode"
              @click="viewMode = mode"
              class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
              :class="
                viewMode === mode
                  ? 'bg-white dark:bg-zinc-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
              "
            >
              {{ mode === 'week' ? '週' : mode === 'month' ? '月' : '自訂' }}
            </button>
          </div>

          <!-- 日期導航（週/月模式） -->
          <template v-if="viewMode !== 'custom'">
            <div
              class="flex items-center gap-1 bg-gray-50 dark:bg-zinc-900/50 rounded-xl p-1 border border-gray-100 dark:border-zinc-700"
            >
              <button
                @click="navigateChart(-1)"
                class="p-1.5 hover:bg-white dark:hover:bg-zinc-700 rounded-lg transition-colors text-gray-500 dark:text-gray-400"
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
                class="p-1.5 hover:bg-white dark:hover:bg-zinc-700 rounded-lg transition-colors text-gray-500 dark:text-gray-400"
              >
                <el-icon><i-ep-arrow-right /></el-icon>
              </button>
            </div>
          </template>

          <!-- 自訂日期範圍 -->
          <template v-else>
            <div class="flex items-center gap-2">
              <input
                type="date"
                v-model="customRange.start"
                class="text-xs font-bold bg-gray-50 dark:bg-zinc-900/50 border border-gray-100 dark:border-zinc-700 rounded-xl px-3 py-2 text-gray-700 dark:text-gray-300 outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
              <span class="text-xs text-gray-400">~</span>
              <input
                type="date"
                v-model="customRange.end"
                class="text-xs font-bold bg-gray-50 dark:bg-zinc-900/50 border border-gray-100 dark:border-zinc-700 rounded-xl px-3 py-2 text-gray-700 dark:text-gray-300 outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
              <button
                @click="fetchChartData"
                class="px-3 py-2 text-xs font-bold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors"
              >
                查詢
              </button>
            </div>
          </template>
        </div>

        <!-- 新增按鈕 -->
        <button
          @click="handleCreateClick"
          class="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white text-sm font-bold rounded-xl hover:bg-emerald-700 shadow-lg shadow-emerald-500/20 transition-all active:scale-95 shrink-0"
        >
          <el-icon><i-ep-plus /></el-icon>
          新增紀錄
        </button>
      </div>

      <!-- 圖表區（TODO：接入圖表 lib） -->
      <div class="p-4 md:p-5">
        <div v-if="chartLoading" class="h-48 flex items-center justify-center">
          <div
            class="animate-spin h-6 w-6 border-4 border-emerald-500 border-t-transparent rounded-full"
          />
        </div>

        <div v-else-if="sortedChartItems.length === 0" class="h-48">
          <BaseEmptyState
            icon="📉"
            title="這段期間沒有紀錄"
            description="從今天開始記錄體重與體脂，追蹤自己的變化"
            action-label="新增第一筆"
            theme="indigo"
            @action="handleCreateClick"
          />
        </div>

        <!-- 圖表佔位區（後續替換成 echarts / chart.js） -->
        <div v-else class="space-y-4">
          <!-- 趨勢圖佔位 -->
          <div
            class="h-58 bg-gray-50 dark:bg-zinc-900/40 rounded-2xl border-2 border-dashed border-gray-200 dark:border-zinc-700 flex flex-col items-center justify-center gap-2 text-gray-400"
          >
            <span class="text-2xl">📈</span>
            <span class="text-sm font-bold">體重趨勢圖（開發中）</span>
            <span class="text-xs opacity-70"
              >{{ sortedChartItems.length }} 筆資料 | {{ chartDateRange.start }} ~
              {{ chartDateRange.end }}</span
            >
          </div>

          <!-- 列表紀錄 -->
          <div class="space-y-2">
            <div
              v-for="item in sortedChartItems.slice().reverse()"
              :key="item.id"
              class="flex items-center justify-between px-4 py-3 rounded-2xl bg-gray-50 dark:bg-zinc-900/40 hover:bg-emerald-50/50 dark:hover:bg-emerald-900/10 transition-colors group"
            >
              <div class="flex items-center gap-4">
                <span class="text-xs font-mono text-gray-400 w-20 shrink-0">{{
                  item.record_date
                }}</span>
                <div class="flex items-center gap-3">
                  <div class="flex items-baseline gap-0.5">
                    <span class="text-base font-black text-gray-800 dark:text-white">{{
                      item.weight
                    }}</span>
                    <span class="text-xs text-gray-400">kg</span>
                  </div>
                  <div v-if="item.body_fat" class="flex items-baseline gap-0.5">
                    <span class="text-sm font-bold text-pink-600 dark:text-pink-400">{{
                      item.body_fat
                    }}</span>
                    <span class="text-xs text-gray-400">%</span>
                  </div>
                  <div v-if="item.tdee" class="hidden sm:flex items-baseline gap-0.5">
                    <span class="text-sm font-bold text-emerald-600 dark:text-emerald-400">{{
                      Math.round(item.tdee)
                    }}</span>
                    <span class="text-xs text-gray-400">kcal</span>
                  </div>
                </div>
              </div>

              <ListActions @edit="handleEditClick(item)" @delete="handleDelete(item)" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Dialog -->
    <BodyMetricFormDialog
      v-model="isDialogVisible"
      :edit-data="editingItem"
      @submit="handleSubmit"
    />
  </div>
</template>
