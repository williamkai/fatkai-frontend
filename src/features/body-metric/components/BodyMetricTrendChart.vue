<script setup lang="ts">
import type { BodyMetricItem } from '../types'
import type { ApexOptions } from 'apexcharts'

const props = defineProps<{
  items: BodyMetricItem[]
  dateRange: { start: string; end: string }
}>()

const chartData = computed(() => {
  return [...props.items].sort((a, b) => a.record_date.localeCompare(b.record_date))
})

const categories = computed(() => {
  return chartData.value.map((item) => {
    if (!item.record_date) return ''
    const [, m = '0', d = '0'] = item.record_date.split('-')
    return `${parseInt(m)}/${parseInt(d)}`
  })
})

const series = computed(() => [
  {
    name: '體重 (kg)',
    type: 'line',
    data: chartData.value.map((item) => item.weight),
  },
  {
    name: '體脂率 (%)',
    type: 'area',
    data: chartData.value.map((item) => item.body_fat ?? null),
  },
])

/** ApexCharts 不會可靠地隨 props 重繪，需用 key 強制 remount */
const chartKey = computed(
  () => `${props.dateRange.start}-${props.dateRange.end}-${props.items.map((i) => i.id).join(',')}`,
)

const chartOptions = computed<ApexOptions>(() => {
  // 1. 直接從既有資料中萃取數值陣列
  const weights = chartData.value.map((i) => i.weight).filter((w) => w !== undefined && w !== null)
  const fats = chartData.value.map((i) => i.body_fat).filter((f) => f !== undefined && f !== null)

  // 2. 在 Vue 階段手動計算並寫死極值 (給予預設值防呆)
  const weightMin = weights.length ? Math.floor(Math.min(...weights) - 5) : 0
  const weightMax = weights.length ? Math.ceil(Math.max(...weights) + 5) : 100

  const fatMin = fats.length ? Math.floor(Math.min(...fats) - 2) : 0
  const fatMax = fats.length ? Math.ceil(Math.max(...fats) + 2) : 100

  return {
    stroke: { width: [3, 2], curve: 'smooth' },
    grid: { padding: { left: 10, right: 10 } },
    yaxis: [
      {
        seriesName: '體重 (kg)',
        title: { text: '體重 (kg)', style: { fontWeight: 'bold' } },
        min: weightMin, // 👉 直接塞入計算好的絕對數字
        max: weightMax, // 👉 直接塞入計算好的絕對數字
        labels: { formatter: (val) => val.toFixed(1) },
      },
      {
        opposite: true,
        seriesName: '體脂率 (%)',
        title: { text: '體脂率 (%)', style: { fontWeight: 'bold' } },
        min: fatMin, // 👉 絕對數字
        max: fatMax, // 👉 絕對數字
        labels: { formatter: (val) => val.toFixed(1) },
      },
    ],
    responsive: [
      {
        breakpoint: 640,
        options: {
          chart: { height: 240, toolbar: { show: false } },
          yaxis: [
            {
              title: { text: undefined },
              min: weightMin, // 👉 確保響應式也被強制塞入絕對數字
              max: weightMax,
              labels: {
                formatter: (val: number) => Math.round(val).toString(),
                style: { fontSize: '10px' },
              },
            },
            {
              opposite: true,
              title: { text: undefined },
              min: fatMin,
              max: fatMax,
              labels: {
                formatter: (val: number) => Math.round(val).toString(),
                style: { fontSize: '10px' },
              },
            },
          ],
          legend: { position: 'bottom', fontSize: '12px', markers: { width: 8, height: 8 } },
        },
      },
    ],
  }
})
</script>

<template>
  <div
    class="bg-white dark:bg-zinc-800/50 rounded-2xl border border-gray-100 dark:border-zinc-700/80 p-3 sm:p-4 shadow-sm"
  >
    <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
      <h3 class="text-sm font-bold text-gray-700 dark:text-gray-200">趨勢圖</h3>
      <span
        class="text-[10px] text-gray-400 font-mono bg-gray-50 dark:bg-zinc-900 px-2 py-1 rounded-lg"
      >
        {{ dateRange.start }} ~ {{ dateRange.end }}
      </span>
    </div>

    <BaseChart
      aria-label="體態指標趨勢圖"
      :key="chartKey"
      type="line"
      height="280"
      :categories="categories"
      :series="series"
      :options="chartOptions"
      class="mt-2"
    />
  </div>
</template>
