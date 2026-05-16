<script setup lang="ts">
import BaseChart from '@/components/Base/BaseChart.vue'
import type { ApexOptions } from 'apexcharts'
import type {
  DietAnalyticsDailyRow,
  DietAnalyticsMonthBucket,
  DietChartMode,
  DietMonthChartMode,
} from '../types'
import type { MonthInRange } from '../utils/dietAnalyticsRange'
import { buildPaddedYAxisBounds, collectFiniteValues } from '../utils/workoutTrendChartAxis'

interface SelectedMonth {
  year: number
  month: number
}

const CALORIES_FALLBACK = { min: 0, max: 3000 }
const MACROS_FALLBACK = { min: 0, max: 300 }

const MONTH_CHART_MODE_BUTTONS: ReadonlyArray<{ key: DietMonthChartMode; label: string }> = [
  { key: 'calories', label: '熱量' },
  { key: 'macros', label: '三大營養素' },
]

const TREND_CHART_MODE_BUTTONS: ReadonlyArray<{ key: DietChartMode; label: string }> = [
  { key: 'calories', label: '熱量' },
  { key: 'macros', label: '三大營養素' },
]

const props = defineProps<{
  byMonth: DietAnalyticsMonthBucket[]
  daily: DietAnalyticsDailyRow[]
  selectedMonth: SelectedMonth | null
  monthsInRange: MonthInRange[]
  queryStartDate: string
  queryEndDate: string
}>()

const monthChartMode = defineModel<DietMonthChartMode>('monthChartMode', { required: true })
const chartMode = defineModel<DietChartMode>('chartMode', { required: true })

const monthBucketMap = computed(() => {
  const map = new Map<string, DietAnalyticsMonthBucket>()
  for (const bucket of props.byMonth) {
    map.set(`${bucket.year}-${bucket.month}`, bucket)
  }
  return map
})

const monthBarChart = computed(() => {
  const categories = props.monthsInRange.map((item) => item.label)

  if (monthChartMode.value === 'calories') {
    const data = props.monthsInRange.map((item) => {
      const bucket = monthBucketMap.value.get(item.key)
      return bucket?.avg_calories_per_logged_day ?? null
    })
    return {
      categories,
      series: [{ name: '平均熱量 (kcal)', data }],
    }
  }

  const proteinData = props.monthsInRange.map((item) => {
    const bucket = monthBucketMap.value.get(item.key)
    return bucket?.avg_protein_per_logged_day ?? null
  })
  const fatData = props.monthsInRange.map((item) => {
    const bucket = monthBucketMap.value.get(item.key)
    return bucket?.avg_fat_per_logged_day ?? null
  })
  const carbData = props.monthsInRange.map((item) => {
    const bucket = monthBucketMap.value.get(item.key)
    return bucket?.avg_carbohydrates_per_logged_day ?? null
  })

  return {
    categories,
    series: [
      { name: '平均蛋白質 (g)', data: proteinData },
      { name: '平均脂肪 (g)', data: fatData },
      { name: '平均碳水 (g)', data: carbData },
    ],
  }
})

const monthBarTitle = computed(() =>
  monthChartMode.value === 'calories' ? '各月平均熱量' : '各月平均三大營養素',
)

const monthBarChartOptions = computed<ApexOptions>(() => {
  const allValues = monthBarChart.value.series.flatMap((series) =>
    collectFiniteValues(series.data as Array<number | null>),
  )
  const fallback = monthChartMode.value === 'calories' ? CALORIES_FALLBACK : MACROS_FALLBACK
  const yTitle = monthChartMode.value === 'calories' ? '平均熱量 (kcal)' : '攝取量 (g)'
  const bounds = buildPaddedYAxisBounds(allValues, { emptyFallback: fallback, floorAtZero: true })
  return {
    yaxis: [{ title: { text: yTitle }, min: bounds.min, max: bounds.max }],
    xaxis: { title: { text: '月份' } },
    plotOptions: { bar: { borderRadius: 4 } },
  }
})

const trendChart = computed(() => {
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

const trendYAxisTitle = computed(() =>
  chartMode.value === 'calories' ? '熱量 (kcal)' : '攝取量 (g)',
)

const trendChartOptions = computed<ApexOptions>(() => {
  const allValues = trendChart.value.series.flatMap((s) =>
    collectFiniteValues(s.data as Array<number | null>),
  )
  const fallback = chartMode.value === 'calories' ? CALORIES_FALLBACK : MACROS_FALLBACK
  const bounds = buildPaddedYAxisBounds(allValues, { emptyFallback: fallback, floorAtZero: true })
  return {
    yaxis: [{ title: { text: trendYAxisTitle.value }, min: bounds.min, max: bounds.max }],
    xaxis: { title: { text: '日期' } },
  }
})

const trendTitle = computed(() => {
  if (!props.selectedMonth) return '每日趨勢'
  return `${props.selectedMonth.year} 年 ${props.selectedMonth.month} 月每日趨勢`
})
</script>

<template>
  <div class="space-y-4">
    <BaseCard class="space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h3 class="font-bold text-base sm:text-lg">{{ monthBarTitle }}</h3>
        <div class="flex gap-2">
          <button
            v-for="mode in MONTH_CHART_MODE_BUTTONS"
            :key="mode.key"
            type="button"
            class="px-3 py-1.5 rounded-lg text-sm font-bold border transition-all"
            :class="
              monthChartMode === mode.key
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-indigo-50 dark:hover:bg-zinc-800'
            "
            @click="monthChartMode = mode.key"
          >
            {{ mode.label }}
          </button>
        </div>
      </div>
      <BaseEmptyState
        v-if="monthsInRange.length === 0"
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
        :options="monthBarChartOptions"
      />
    </BaseCard>

    <BaseCard class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h3 class="font-bold text-base sm:text-lg">{{ trendTitle }}</h3>
        <div class="flex gap-2">
          <button
            v-for="mode in TREND_CHART_MODE_BUTTONS"
            :key="mode.key"
            type="button"
            class="px-3 py-1.5 rounded-lg text-sm font-bold border transition-all"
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
          :options="trendChartOptions"
        />
        <div class="text-xs text-gray-400 dark:text-zinc-500 text-right">
          {{ trendChart.categories[0] }} ~
          {{ trendChart.categories[trendChart.categories.length - 1] }}，共
          {{ trendChart.categories.length }} 個記錄日
        </div>
      </div>
    </BaseCard>
  </div>
</template>
