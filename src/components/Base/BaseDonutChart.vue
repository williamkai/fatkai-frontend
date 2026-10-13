<script setup lang="ts">
import VueApexCharts from 'vue3-apexcharts'
import type { ApexOptions } from 'apexcharts'

import { CHART_SERIES_COLORS, chartLabelColor } from './chartTheme'

const props = withDefaults(
  defineProps<{
    ariaLabel?: string
    series: number[]
    labels: string[]
    colors?: string[]
    height?: number
    centerLabel?: string
    centerFormatter?: () => string
    /** 提示框數值格式（含單位由呼叫端決定），預設四捨五入後只顯示數字 */
    valueFormatter?: (value: number) => string
    fontSize?: string
  }>(),
  {
    colors: () => CHART_SERIES_COLORS.slice(0, 4),
    height: 260,
    centerLabel: '總計',
  },
)

const themeStore = useThemeStore()

const labelColor = computed(() => chartLabelColor(themeStore.isDark))

const finalOptions = computed<ApexOptions>(() => {
  const isDark = themeStore.isDark
  const textColor = labelColor.value

  return {
    chart: {
      fontFamily: 'inherit',
      background: 'transparent',
      toolbar: { show: false },
      animations: { enabled: true, easing: 'easeinout', speed: 800 },
    },
    theme: { mode: isDark ? 'dark' : 'light' },
    labels: props.labels,
    colors: props.colors,
    dataLabels: { enabled: false },
    legend: {
      position: 'bottom',
      labels: { colors: textColor },
    },
    plotOptions: {
      pie: {
        donut: {
          size: '70%',
          labels: {
            show: true,
            name: {
              fontSize: props.fontSize ?? '11px',
              offsetY: -4,
              color: textColor,
            },
            value: {
              fontSize: props.fontSize ? `${parseInt(props.fontSize) + 3}px` : '14px',
              fontWeight: 'bold',
              offsetY: 4,
              color: textColor,
            },
            total: {
              show: true,
              label: props.centerLabel,
              fontSize: props.fontSize ?? '11px',
              color: textColor,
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
      theme: isDark ? 'dark' : 'light',
      y: {
        formatter: props.valueFormatter ?? ((value: number): string => `${Math.round(value)}`),
      },
    },
  }
})
</script>

<template>
  <div class="w-full" role="img" :aria-label="ariaLabel ?? '資料圖表'">
    <VueApexCharts
      :key="String(themeStore.isDark)"
      type="donut"
      :height="height"
      :options="finalOptions"
      :series="series"
    />
  </div>
</template>
