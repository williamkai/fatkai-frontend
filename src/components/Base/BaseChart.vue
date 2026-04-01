<script setup lang="ts">
import { computed } from 'vue'
import VueApexCharts from 'vue3-apexcharts'
import type { ApexOptions } from 'apexcharts'

const props = withDefaults(
  defineProps<{
    /** 圖表類型 */
    type?: 'line' | 'area' | 'bar' | 'pie' | 'donut' | 'radar' | 'heatmap'
    /** 圖表高度 */
    height?: string | number
    /** 數據序列 (直接從 ApexOptions 提取型別，最安全) */
    series: ApexOptions['series']
    /** X 軸標籤 (可選，如果是圓餅圖就不需要) */
    categories?: string[] | number[]
    /** 自訂/覆蓋的 ApexCharts 設定 */
    options?: ApexOptions
  }>(),
  {
    type: 'line',
    height: 350,
    categories: () => [],
    options: () => ({}),
  },
)

// ─── 預設全域圖表樣式 (Theme / Grid / Font) ────────────────────────
const defaultOptions = computed<ApexOptions>(() => {
  const isDark = document.documentElement.classList.contains('dark')

  return {
    chart: {
      fontFamily: 'inherit',
      background: 'transparent',
      toolbar: { show: false },
      zoom: { enabled: false },
      animations: {
        enabled: true,
        easing: 'easeinout',
        speed: 800,
      },
    },
    theme: {
      mode: isDark ? 'dark' : 'light',
    },
    colors: ['#10b981', '#6366f1', '#f59e0b', '#ef4444', '#8b5cf6'],
    grid: {
      borderColor: isDark ? '#3f3f46' : '#f3f4f6',
      strokeDashArray: 4,
      xaxis: { lines: { show: false } },
      yaxis: { lines: { show: true } },
    },
    dataLabels: {
      enabled: false,
    },
    stroke: {
      curve: 'smooth',
      width: props.type === 'line' || props.type === 'area' ? 3 : 0,
    },
    xaxis: {
      categories: props.categories.length ? props.categories : undefined,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        style: { colors: '#9ca3af' },
      },
    },
    yaxis: {
      labels: {
        style: { colors: '#9ca3af' },
      },
    },
    tooltip: {
      theme: isDark ? 'dark' : 'light',
      y: {
        formatter: (val: number) => val.toString(),
      },
    },
    legend: {
      position: 'top',
      horizontalAlign: 'right',
    },
  }
})

// ─── 深度合併 Options ──────────────────────────────────────────
const finalOptions = computed<ApexOptions>(() => {
  return {
    ...defaultOptions.value,
    ...props.options,
    chart: { ...defaultOptions.value.chart, ...props.options?.chart },
    xaxis: { ...defaultOptions.value.xaxis, ...props.options?.xaxis },
    stroke: { ...defaultOptions.value.stroke, ...props.options?.stroke },
  }
})
</script>

<template>
  <div class="base-chart-container w-full">
    <VueApexCharts :type="type" :height="height" :options="finalOptions" :series="series" />
  </div>
</template>

<style scoped>
/* 修正：移除反斜線，改用單引號與雙引號交錯 */
.base-chart-container {
  min-height: v-bind("typeof height === 'number' ? height + 'px' : height");
}
</style>
