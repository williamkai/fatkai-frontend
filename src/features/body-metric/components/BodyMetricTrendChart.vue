<script setup lang="ts">
import { computed } from 'vue'
import type { BodyMetricItem } from '../types'
import type { ApexOptions } from 'apexcharts'

const props = defineProps<{
  items: BodyMetricItem[]
  dateRange: { start: string; end: string }
}>()

// 1. 確保圖表資料是「由舊到新」排序 (左到右)
const chartData = computed(() => {
  return [...props.items].sort((a, b) => a.record_date.localeCompare(b.record_date))
})

// 2. 準備 X 軸日期標籤 (將 YYYY-MM-DD 轉為 MM/DD)
const categories = computed(() => {
  return chartData.value.map((item) => {
    if (!item.record_date) return '' // 沒日期就回傳空字串

    const [, m = '0', d = '0'] = item.record_date.split('-')
    return `${parseInt(m)}/${parseInt(d)}`
  })
})

// 3. 準備 Y 軸兩組數據 (體重與體脂)
const series = computed(() => [
  {
    name: '體重 (kg)',
    type: 'line', // 體重用實心折線
    data: chartData.value.map((item) => item.weight),
  },
  {
    name: '體脂率 (%)',
    type: 'area', // 體脂用帶有透明背景的面積圖來區分
    data: chartData.value.map((item) => item.body_fat ?? null), // 沒量體脂的日子給 null，圖表會自動斷開或略過
  },
])

// 4. 客製化 ApexCharts 設定 (雙 Y 軸與範圍縮放)
const chartOptions = computed<ApexOptions>(() => ({
  stroke: {
    width: [3, 2], // 體重線粗一點，體脂線細一點
    curve: 'smooth',
  },
  yaxis: [
    {
      // 左側 Y 軸 (體重)
      seriesName: '體重 (kg)',
      title: { text: '體重 (kg)', style: { fontWeight: 'bold' } },
      // 動態抓取最小值與最大值，讓線條波動更明顯
      min: (min) => Math.floor(min - 2),
      max: (max) => Math.ceil(max + 2),
      labels: { formatter: (val) => val.toFixed(1) },
    },
    {
      // 右側 Y 軸 (體脂)
      opposite: true,
      seriesName: '體脂率 (%)',
      title: { text: '體脂率 (%)', style: { fontWeight: 'bold' } },
      min: (min) => Math.floor(min - 2),
      max: (max) => Math.ceil(max + 2),
      labels: { formatter: (val) => val.toFixed(1) },
    },
  ],
}))
</script>

<template>
  <div
    class="bg-white dark:bg-zinc-800/50 rounded-2xl border border-gray-100 dark:border-zinc-700/80 p-4 shadow-sm"
  >
    <div class="mb-2 flex items-center justify-between">
      <h3 class="text-sm font-bold text-gray-700 dark:text-gray-200">趨勢圖</h3>
      <span
        class="text-[10px] text-gray-400 font-mono bg-gray-50 dark:bg-zinc-900 px-2 py-1 rounded-lg"
      >
        {{ dateRange.start }} ~ {{ dateRange.end }}
      </span>
    </div>

    <BaseChart
      type="line"
      height="280"
      :categories="categories"
      :series="series"
      :options="chartOptions"
    />
  </div>
</template>
