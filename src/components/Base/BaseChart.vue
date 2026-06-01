<script setup lang="ts">
import VueApexCharts from 'vue3-apexcharts'
import type { ApexOptions, ApexYAxis } from 'apexcharts'

const themeStore = useThemeStore()

const props = withDefaults(
  defineProps<{
    type?: 'line' | 'area' | 'bar' | 'radar' | 'heatmap' | 'rangeArea'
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

/** 軸刻度文字（與網頁次要文字對齊） */
const AXIS_TICK_COLOR = '#9ca3af'

const axisTitleColor = computed(() => (themeStore.isDark ? '#e4e4e7' : '#374151'))
const legendLabelColor = computed(() => (themeStore.isDark ? '#e4e4e7' : '#374151'))

function mergeSingleYAxis(
  baseY: ApexYAxis,
  patch: ApexYAxis | undefined,
  titleColor: string,
): ApexYAxis {
  if (!patch) {
    return {
      ...baseY,
      title: baseY.title
        ? { ...baseY.title, style: { ...baseY.title.style, color: titleColor } }
        : { text: undefined },
    }
  }
  return {
    ...baseY,
    ...patch,
    labels: {
      ...baseY.labels,
      ...patch.labels,
      style: {
        ...baseY.labels?.style,
        ...patch.labels?.style,
      },
    },
    title:
      patch.title !== undefined && patch.title !== null
        ? {
            ...baseY.title,
            ...patch.title,
            style: {
              ...baseY.title?.style,
              ...patch.title?.style,
              color: titleColor,
            },
          }
        : baseY.title
          ? {
              ...baseY.title,
              style: { ...baseY.title.style, color: titleColor },
            }
          : { text: undefined },
  }
}

function mergeYAxisWithDefaults(
  baseY: ApexYAxis,
  incoming: ApexOptions['yaxis'],
  titleColor: string,
): ApexYAxis | ApexYAxis[] | undefined {
  if (incoming === undefined) {
    return mergeSingleYAxis(baseY, undefined, titleColor)
  }
  if (Array.isArray(incoming)) {
    return incoming.map((patch) => mergeSingleYAxis(baseY, patch, titleColor))
  }
  return mergeSingleYAxis(baseY, incoming, titleColor)
}

const defaultOptions = computed<ApexOptions>(() => {
  const isDark = themeStore.isDark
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
      labels: { style: { colors: AXIS_TICK_COLOR } },
    },
    yaxis: {
      labels: { style: { colors: AXIS_TICK_COLOR } },
    },
    tooltip: {
      theme: isDark ? 'dark' : 'light',
      y: {
        formatter: (val: number | null) => {
          if (val === null || val === undefined) return '—'
          return val.toString()
        },
      },
    },
    legend: { position: 'top', horizontalAlign: 'right' },
  }
})

const finalOptions = computed<ApexOptions>(() => {
  const base = defaultOptions.value
  const incoming = props.options
  const titleColor = axisTitleColor.value
  const legendColor = legendLabelColor.value

  const baseYaxis = base.yaxis as ApexYAxis
  const mergedYaxis = mergeYAxisWithDefaults(baseYaxis, incoming?.yaxis, titleColor)

  const mergedXaxis = {
    ...base.xaxis,
    ...incoming?.xaxis,
    labels: {
      ...base.xaxis?.labels,
      ...incoming?.xaxis?.labels,
      style: {
        ...base.xaxis?.labels?.style,
        ...incoming?.xaxis?.labels?.style,
      },
    },
  }

  const combinedXTitle = incoming?.xaxis?.title ?? base.xaxis?.title
  if (combinedXTitle) {
    mergedXaxis.title = {
      ...base.xaxis?.title,
      ...incoming?.xaxis?.title,
      style: {
        ...base.xaxis?.title?.style,
        ...incoming?.xaxis?.title?.style,
        color: titleColor,
      },
    }
  }

  const mergedLegend = {
    ...base.legend,
    ...incoming?.legend,
    labels: {
      ...base.legend?.labels,
      ...incoming?.legend?.labels,
      colors: incoming?.legend?.labels?.colors ?? legendColor,
    },
  }

  const isDark = themeStore.isDark
  const mergedTooltip = {
    ...base.tooltip,
    ...incoming?.tooltip,
    theme: (isDark ? 'dark' : 'light') as 'dark' | 'light',
    style: {
      fontSize: '12px',
      ...base.tooltip?.style,
      ...incoming?.tooltip?.style,
    },
  }

  return {
    ...base,
    ...incoming,
    chart: { ...base.chart, ...incoming?.chart },
    xaxis: mergedXaxis,
    yaxis: mergedYaxis,
    stroke: { ...base.stroke, ...incoming?.stroke },
    plotOptions: { ...base.plotOptions, ...incoming?.plotOptions },
    legend: mergedLegend,
    tooltip: mergedTooltip,
    annotations: incoming?.annotations,
    theme: { ...base.theme, ...incoming?.theme, mode: isDark ? 'dark' : 'light' },
  }
})
</script>

<template>
  <div class="w-full">
    <VueApexCharts
      :key="String(themeStore.isDark)"
      :type="type"
      :height="height"
      :options="finalOptions"
      :series="series"
    />
  </div>
</template>
