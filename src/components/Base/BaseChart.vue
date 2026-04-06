<script setup lang="ts">
import VueApexCharts from 'vue3-apexcharts'
import type { ApexOptions } from 'apexcharts'

const props = withDefaults(
  defineProps<{
    type?: 'line' | 'area' | 'bar' | 'radar' | 'heatmap'
    height?: string | number
    series: ApexOptions['series']
    categories?: string[] | number[]
    options?: ApexOptions
  }>(),
  {
    type: 'line',
    height: 350,
    categories: () => [],
    options: () => ({}),
  },
)

const defaultOptions = computed<ApexOptions>(() => {
  const isDark = document.documentElement.classList.contains('dark')
  return {
    chart: {
      fontFamily: 'inherit',
      background: 'transparent',
      toolbar: { show: false },
      zoom: { enabled: false },
      animations: { enabled: true, easing: 'easeinout', speed: 800 },
    },
    theme: { mode: isDark ? 'dark' : 'light' },
    colors: ['#10b981', '#6366f1', '#f59e0b', '#ef4444', '#8b5cf6'],
    grid: {
      borderColor: isDark ? '#3f3f46' : '#f3f4f6',
      strokeDashArray: 4,
      xaxis: { lines: { show: false } },
      yaxis: { lines: { show: true } },
    },
    dataLabels: { enabled: false },
    stroke: {
      curve: 'smooth',
      width: props.type === 'line' || props.type === 'area' ? 3 : 0,
    },
    xaxis: {
      categories: props.categories?.length ? props.categories : undefined,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: { style: { colors: '#9ca3af' } },
    },
    yaxis: {
      labels: { style: { colors: '#9ca3af' } },
    },
    tooltip: {
      theme: isDark ? 'dark' : 'light',
      y: {
        formatter: (val: number | null) => {
          if (val === null || val === undefined) return '—' // ← 加這個
          return val.toString()
        },
      },
    },
    legend: { position: 'top', horizontalAlign: 'right' },
  }
})

const finalOptions = computed<ApexOptions>(() => ({
  ...defaultOptions.value,
  ...props.options,
  chart: { ...defaultOptions.value.chart, ...props.options?.chart },
  xaxis: { ...defaultOptions.value.xaxis, ...props.options?.xaxis },
  stroke: { ...defaultOptions.value.stroke, ...props.options?.stroke },
  plotOptions: { ...defaultOptions.value.plotOptions, ...props.options?.plotOptions },
}))
</script>

<template>
  <div class="w-full">
    <VueApexCharts :type="type" :height="height" :options="finalOptions" :series="series" />
  </div>
</template>
