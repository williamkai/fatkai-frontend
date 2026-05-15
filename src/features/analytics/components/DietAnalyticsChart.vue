<script setup lang="ts">
import BaseChart from '@/components/Base/BaseChart.vue'
import type { DietAnalyticsDailyRow, DietAnalyticsMonthBucket, DietChartMode } from '../types'

interface SelectedMonth {
  year: number
  month: number
}

const MONTH_SHORT = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']

const CHART_MODE_BUTTONS: ReadonlyArray<{ key: DietChartMode; label: string }> = [
  { key: 'calories', label: '熱量' },
  { key: 'macros', label: '三大營養素' },
]

const props = defineProps<{
  byMonth: DietAnalyticsMonthBucket[]
  daily: DietAnalyticsDailyRow[]
  selectedMonth: SelectedMonth | null
  queryYear: number
}>()

const chartMode = defineModel<DietChartMode>('chartMode', { required: true })

// ─── 上段：12 月平均熱量 bar chart ────────────────────────────
const monthBarChart = computed(() => {
  const bucketMap = new Map<number, DietAnalyticsMonthBucket>()
  for (const b of props.byMonth) {
    if (b.year === props.queryYear) bucketMap.set(b.month, b)
  }
  const data = MONTH_SHORT.map((_, idx) => {
    const b = bucketMap.get(idx + 1)
    return b?.avg_calories_per_logged_day ?? null
  })
  return {
    categories: MONTH_SHORT.map((m) => `${m}月`),
    series: [{ name: '平均熱量 (kcal)', data }],
  }
})

// ─── 下段：每日趨勢折線 ────────────────────────────────────────
const trendChart = computed(() => {
  // API 回傳由新→舊，圖表需由舊→新
  const sorted = [...props.daily].reverse() as DietAnalyticsDailyRow[]
  const categories = sorted.map((d) => d.target_date)

  if (chartMode.value === 'calories') {
    return {
      categories,
      series: [{ name: '熱量 (kcal)', data: sorted.map((d) => d.total_calories) }],
    }
  }
  return {
    categories,
    series: [
      { name: '蛋白質 (g)', data: sorted.map((d) => d.total_protein) },
      { name: '脂肪 (g)', data: sorted.map((d) => d.total_fat) },
      { name: '碳水 (g)', data: sorted.map((d) => d.total_carbohydrates) },
    ],
  }
})

const trendTitle = computed(() => {
  if (!props.selectedMonth) return '區間每日趨勢'
  return `${props.selectedMonth.month} 月每日趨勢`
})

const trendYAxisTitle = computed(() =>
  chartMode.value === 'calories' ? '熱量 (kcal)' : '攝取量 (g)',
)
</script>

<template>
  <div class="space-y-4">
    <!-- 上段：各月平均熱量 bar chart（固定顯示） -->
    <BaseCard>
      <h3 class="font-bold text-base text-center mb-3">{{ queryYear }} 年各月平均熱量</h3>
      <BaseEmptyState
        v-if="byMonth.length === 0"
        icon="📊"
        title="查詢區間內尚無月份資料"
        description="請調整日期範圍後重新查詢。"
      />
      <BaseChart
        v-else
        type="bar"
        :height="220"
        :categories="monthBarChart.categories"
        :series="monthBarChart.series"
        :options="{
          yaxis: [{ title: { text: '平均熱量 (kcal)' } }],
          xaxis: { title: { text: '月份' } },
          plotOptions: { bar: { borderRadius: 4 } },
        }"
      />
    </BaseCard>

    <!-- 下段：每日趨勢折線（含切換鈕） -->
    <BaseCard class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h3 class="font-bold text-base">{{ trendTitle }}</h3>
        <div class="flex gap-2">
          <button
            v-for="mode in CHART_MODE_BUTTONS"
            :key="mode.key"
            type="button"
            class="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all"
            :class="
              chartMode === mode.key
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-indigo-50 dark:hover:bg-zinc-800'
            "
            @click="chartMode = mode.key"
          >
            {{ mode.label }}
          </button>
        </div>
      </div>

      <BaseEmptyState
        v-if="trendChart.categories.length === 0"
        icon="🍽️"
        title="所選期間無任何紀錄"
        description="請選擇其他月份或切換到「全部」。"
      />
      <BaseEmptyState
        v-else-if="trendChart.categories.length < 2"
        icon="📉"
        title="資料點不足，暫時無法顯示趨勢圖"
        description="至少需要 2 個不同日期的紀錄才能顯示走勢。"
      />
      <div v-else class="space-y-2">
        <BaseChart
          type="line"
          :height="260"
          :categories="trendChart.categories"
          :series="trendChart.series"
          :options="{
            yaxis: [{ title: { text: trendYAxisTitle } }],
            xaxis: { title: { text: '日期' } },
          }"
        />
        <div class="text-xs text-gray-400 dark:text-zinc-500 text-right">
          {{ trendChart.categories[0] }} ~ {{ trendChart.categories[trendChart.categories.length - 1] }}，共
          {{ trendChart.categories.length }} 個記錄日
        </div>
      </div>
    </BaseCard>
  </div>
</template>
