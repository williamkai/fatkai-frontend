import type { ApexAxisChartSeries, ApexOptions } from 'apexcharts'
import { CHART_ACCENT_COLORS, themedColor } from '@/components/Base/chartTheme'
import type { WeightTrendDaily, WeightTrendWeekly } from '../types'
import { WEIGHT_TREND_FLAG_LABELS } from '../constants/weightTrendLabels'
import { formatInsightsShortDate, shouldShowYearInInsightsDates } from './insightsDateFormat'
import { buildPaddedYAxisBounds, collectFiniteValues } from './workoutTrendChartAxis'

const WEIGHT_Y_FALLBACK = { min: 50, max: 100 }
const FONT = { axisTick: '13px', legend: '13px', tooltip: '14px', yAxis: '13px' } as const

export interface WeightTrendChartModel {
  categories: string[]
  series: ApexAxisChartSeries
  options: ApexOptions
  /** 有實測值的天數；< 2 時不畫圖 */
  measuredPointCount: number
}

function compactXAxis(pointCount: number): ApexOptions['xaxis'] {
  return {
    tickAmount: Math.min(8, Math.max(pointCount - 1, 1)),
    labels: {
      rotate: -35,
      hideOverlappingLabels: true,
      trim: true,
      style: { fontSize: FONT.axisTick },
    },
  }
}

/** 主圖：實測為淡色小點、趨勢為粗線、水分波動日為醒目標記（資料全來自後端／本機計算結果，不在此重算） */
export function buildWeightTrendChartModel(
  daily: WeightTrendDaily[],
  isDark: boolean,
): WeightTrendChartModel {
  const dates = daily.map((d) => d.record_date)
  const useYear = shouldShowYearInInsightsDates(dates)
  const categories = dates.map((d) => formatInsightsShortDate(d, useYear))

  const trendData = daily.map((d) => d.trend)
  const measuredData = daily.map((d) => d.weight)
  const flaggedData = daily.map((d) => (d.flag ? d.weight : null))

  const series: ApexAxisChartSeries = [
    { name: '趨勢體重 (kg)', type: 'line', data: trendData },
    { name: '實測體重 (kg)', type: 'line', data: measuredData },
    { name: WEIGHT_TREND_FLAG_LABELS.likely_water_fluctuation, type: 'line', data: flaggedData },
  ]

  const bounds = buildPaddedYAxisBounds(
    [...collectFiniteValues(trendData), ...collectFiniteValues(measuredData)],
    { emptyFallback: WEIGHT_Y_FALLBACK, floorAtZero: false },
  )

  const trendColor = themedColor(CHART_ACCENT_COLORS.primary, isDark)
  const measuredColor = themedColor(CHART_ACCENT_COLORS.measured, isDark)
  const flagColor = themedColor(CHART_ACCENT_COLORS.warning, isDark)

  const options: ApexOptions = {
    chart: { type: 'line', animations: { enabled: false } },
    colors: [trendColor, measuredColor, flagColor],
    // 實測與波動標記只畫點，不連線（缺紀錄日不補點）
    stroke: { width: [3.5, 0, 0], curve: 'smooth' },
    markers: {
      size: [0, 3, 6],
      strokeWidth: 0,
      hover: { size: 6 },
    },
    fill: { opacity: [1, 0.55, 1] },
    yaxis: {
      min: bounds.min,
      max: bounds.max,
      labels: { formatter: (val) => val.toFixed(1), style: { fontSize: FONT.yAxis } },
      title: { text: '體重 (kg)' },
    },
    legend: { position: 'top', fontSize: FONT.legend },
    xaxis: compactXAxis(daily.length),
    tooltip: {
      style: { fontSize: FONT.tooltip },
      x: {
        formatter: (_val: number, opts?: { dataPointIndex?: number }) =>
          dates[opts?.dataPointIndex ?? 0] ?? '',
      },
      y: {
        formatter: (val: number | null) =>
          val === null || val === undefined || Number.isNaN(val) ? '—' : `${val.toFixed(2)} kg`,
      },
    },
  }

  return {
    categories,
    series,
    options,
    measuredPointCount: measuredData.filter((v) => v !== null).length,
  }
}

export interface WeightTrendWeeklyChartModel {
  categories: string[]
  series: ApexAxisChartSeries
  options: ApexOptions
  /** 有與上週比較值的週數 */
  comparablePointCount: number
}

/** 每週變化長條圖（change_kg 為本週平均 − 上週平均；上週無紀錄為 null，該週不畫） */
export function buildWeightTrendWeeklyChartModel(
  weekly: WeightTrendWeekly[],
  isDark: boolean,
): WeightTrendWeeklyChartModel {
  const dates = weekly.map((w) => w.week_start)
  const useYear = shouldShowYearInInsightsDates(dates)
  const categories = dates.map((d) => formatInsightsShortDate(d, useYear))
  const data = weekly.map((w) => w.change_kg)
  const color = themedColor(CHART_ACCENT_COLORS.primary, isDark)

  return {
    categories,
    series: [{ name: '與上週平均差 (kg)', type: 'bar', data }],
    comparablePointCount: data.filter((v) => v !== null).length,
    options: {
      chart: { type: 'bar', animations: { enabled: false } },
      colors: [color],
      plotOptions: { bar: { columnWidth: '55%', borderRadius: 3 } },
      dataLabels: { enabled: false },
      yaxis: {
        labels: { formatter: (val) => val.toFixed(1), style: { fontSize: FONT.yAxis } },
        title: { text: '週變化 (kg)' },
      },
      legend: { show: false },
      xaxis: compactXAxis(weekly.length),
      tooltip: {
        style: { fontSize: FONT.tooltip },
        x: {
          formatter: (_val: number, opts?: { dataPointIndex?: number }) =>
            `${dates[opts?.dataPointIndex ?? 0] ?? ''} 起的一週`,
        },
        y: {
          formatter: (val: number | null) =>
            val === null || val === undefined || Number.isNaN(val)
              ? '—'
              : `${val > 0 ? '+' : ''}${val.toFixed(2)} kg`,
        },
      },
    },
  }
}
