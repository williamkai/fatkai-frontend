<script setup lang="ts">
import VueApexCharts from 'vue3-apexcharts'
import type { ApexOptions } from 'apexcharts'

const props = withDefaults(
  defineProps<{
    series: number[]
    labels: string[]
    colors?: string[]
    height?: number
    centerLabel?: string
    centerFormatter?: () => string
    fontSize?: string
  }>(),
  {
    colors: () => ['#10b981', '#6366f1', '#f59e0b', '#ef4444'],
    height: 260,
    centerLabel: '總計',
  },
)

const isDark = computed(() => document.documentElement.classList.contains('dark'))

const finalOptions = computed<ApexOptions>(() => ({
  chart: {
    fontFamily: 'inherit',
    background: 'transparent',
    toolbar: { show: false },
    animations: { enabled: true, easing: 'easeinout', speed: 800 },
  },
  theme: { mode: isDark.value ? 'dark' : 'light' },
  labels: props.labels,
  colors: props.colors,
  dataLabels: { enabled: false },
  legend: { position: 'bottom' },
  plotOptions: {
    pie: {
      donut: {
        size: '70%',
        labels: {
          show: true,
          name: {
            fontSize: props.fontSize ?? '11px',
            offsetY: -4,
          },
          value: {
            fontSize: props.fontSize ? `${parseInt(props.fontSize) + 3}px` : '14px',
            fontWeight: 'bold',
            offsetY: 4,
          },
          total: {
            show: true,
            label: props.centerLabel,
            fontSize: props.fontSize ?? '11px',
            formatter:
              props.centerFormatter ??
              (() => {
                const total = props.series.reduce((a, b) => a + b, 0)
                return `${Math.round(total)}`
              }),
          },
        },
      },
    },
  },
  tooltip: {
    theme: isDark.value ? 'dark' : 'light',
    y: { formatter: (val: number) => `${Math.round(val)} kcal` },
  },
}))
</script>

<template>
  <div class="w-full">
    <VueApexCharts type="donut" :height="height" :options="finalOptions" :series="series" />
  </div>
</template>
