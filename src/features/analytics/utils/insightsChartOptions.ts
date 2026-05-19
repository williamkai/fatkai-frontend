import type { ApexAxisChartSeries, ApexOptions } from 'apexcharts'
import { getInsightsEnergyChartColor } from '../constants/insights-energy-chart-colors'
import type { InsightsDailyPoint, InsightsMeta, InsightsTdeeConfidence } from '../types'
import type { DietGapRange } from './dietGapsFromDaily'
import { buildPaddedYAxisBounds, collectFiniteValues } from './workoutTrendChartAxis'

const ENERGY_Y_FALLBACK = { min: 0, max: 3000 }
const WEIGHT_Y_FALLBACK = { min: 50, max: 100 }

export interface InsightsChartContext {
  categories: string[]
  /** categories[i] 對應的 ISO 曆日 */
  dates: string[]
}

export function shouldUseYearInChartLabels(daily: InsightsDailyPoint[]): boolean {
  if (daily.length === 0) return false
  if (daily.length > 90) return true
  const years = new Set(daily.map((p) => p.target_date.slice(0, 4)))
  return years.size > 1
}

export function formatInsightsDateLabel(isoDate: string, useYear: boolean): string {
  const [y = '0000', m = '0', d = '0'] = isoDate.split('-')
  if (useYear) {
    return `${y.slice(2)}/${parseInt(m, 10)}/${parseInt(d, 10)}`
  }
  return `${parseInt(m, 10)}/${parseInt(d, 10)}`
}

export function buildInsightsChartContext(daily: InsightsDailyPoint[]): InsightsChartContext {
  const useYear = shouldUseYearInChartLabels(daily)
  const dates = daily.map((p) => p.target_date)
  const categories = dates.map((d) => formatInsightsDateLabel(d, useYear))
  return { categories, dates }
}

function buildInsightsXAxisOptions(pointCount: number): ApexOptions['xaxis'] {
  const hideLabels = pointCount > 60
  return {
    tickAmount: Math.min(8, Math.max(pointCount - 1, 1)),
    labels: {
      show: !hideLabels,
      rotate: hideLabels ? 0 : -35,
      hideOverlappingLabels: true,
      trim: true,
      style: { fontSize: '11px' },
    },
  }
}

function buildInsightsTooltipOptions(dates: string[]): ApexOptions['tooltip'] {
  return {
    x: {
      formatter: (_val: number, opts?: { dataPointIndex?: number }) => {
        const index = opts?.dataPointIndex ?? 0
        return dates[index] ?? ''
      },
    },
    y: {
      formatter: (val: number | null) => {
        if (val === null || val === undefined || Number.isNaN(val)) return '—'
        return Math.round(val).toLocaleString()
      },
    },
  }
}

function findCategoryIndexByDate(dates: string[], isoDate: string): number {
  return dates.indexOf(isoDate)
}

function buildGapAnnotations(
  ctx: InsightsChartContext,
  dietGapRanges: DietGapRange[],
  isDark: boolean,
): ApexOptions['annotations'] {
  if (dietGapRanges.length === 0) return undefined

  const xaxisRanges = dietGapRanges
    .map((gap) => {
      const xStart = findCategoryIndexByDate(ctx.dates, gap.start)
      const xEnd = findCategoryIndexByDate(ctx.dates, gap.end)
      if (xStart < 0 || xEnd < 0) return null
      return {
        x: ctx.categories[xStart],
        x2: ctx.categories[xEnd],
        fillColor: isDark ? 'rgba(113, 113, 122, 0.25)' : 'rgba(156, 163, 175, 0.2)',
        borderColor: 'transparent',
        opacity: 1,
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)

  if (xaxisRanges.length === 0) return undefined
  return { xaxis: xaxisRanges }
}

function buildProjectedSpanAnnotation(
  ctx: InsightsChartContext,
  daily: InsightsDailyPoint[],
  isDark: boolean,
): ApexOptions['annotations'] {
  const firstAfter = daily.find((p) => p.is_after_last_body)
  if (!firstAfter) return undefined

  const xStart = findCategoryIndexByDate(ctx.dates, firstAfter.target_date)
  const xEnd = ctx.categories.length - 1
  if (xStart < 0 || xEnd < xStart) return undefined

  return {
    xaxis: [
      {
        x: ctx.categories[xStart],
        x2: ctx.categories[xEnd],
        fillColor: isDark ? 'rgba(99, 102, 241, 0.12)' : 'rgba(99, 102, 241, 0.08)',
        borderColor: 'transparent',
        label: {
          text: '推估區間',
          style: {
            fontSize: '10px',
            color: isDark ? '#a1a1aa' : '#6b7280',
            background: 'transparent',
          },
        },
      },
    ],
  }
}

function dayHasMaintenanceBand(p: InsightsDailyPoint): boolean {
  return p.bmr_kcal != null && p.formula_tdee_kcal != null && p.formula_tdee_kcal >= p.bmr_kcal
}

/** 至少一日有 BMR+TDEE 即顯示 BMR 參考虛線 */
export function hasMaintenanceBand(daily: InsightsDailyPoint[]): boolean {
  return daily.some(dayHasMaintenanceBand)
}

/** 至少兩個有限值才適合畫折線 */
export function countFiniteEnergyPoints(daily: InsightsDailyPoint[]): number {
  return daily.filter(
    (p) =>
      p.consumed_kcal != null ||
      p.target_kcal != null ||
      p.formula_tdee_kcal != null ||
      p.bmr_kcal != null,
  ).length
}

export function countFiniteWeightPoints(daily: InsightsDailyPoint[]): number {
  return daily.filter((p) => p.weight_kg != null || p.projected_weight_kg != null).length
}

export interface InsightsEnergyChartModel {
  categories: string[]
  series: ApexAxisChartSeries
  options: ApexOptions
  finitePointCount: number
}

export function buildEnergyChartModel(
  daily: InsightsDailyPoint[],
  dietGapRanges: DietGapRange[],
  tdeeConfidence: InsightsTdeeConfidence | null,
  isDark: boolean,
): InsightsEnergyChartModel {
  const ctx = buildInsightsChartContext(daily)

  const consumedData = daily.map((p) => p.consumed_kcal)
  const targetData = daily.map((p) => p.target_kcal)
  const maintenanceData = daily.map((p) => p.formula_tdee_kcal)
  const bmrData = daily.map((p) => p.bmr_kcal)
  const showMaintenanceBand = hasMaintenanceBand(daily)

  const hasCalibratedLine =
    tdeeConfidence !== null &&
    tdeeConfidence !== 'low' &&
    daily.some((p) => p.calibrated_target_kcal != null)

  const series: ApexAxisChartSeries = []
  const strokeWidth: number[] = []
  const strokeDashArray: number[] = []
  const colors: string[] = []

  if (showMaintenanceBand) {
    series.push({ name: 'BMR 下限 (kcal)', type: 'line', data: bmrData })
    strokeWidth.push(2)
    strokeDashArray.push(5)
    colors.push(getInsightsEnergyChartColor('bmr', isDark))

    series.push({ name: '維持熱量 (TDEE)', type: 'line', data: maintenanceData })
    strokeWidth.push(2)
    strokeDashArray.push(6)
    colors.push(getInsightsEnergyChartColor('maintenance', isDark))
  } else {
    series.push({ name: '維持熱量 (TDEE)', type: 'line', data: maintenanceData })
    strokeWidth.push(2)
    strokeDashArray.push(6)
    colors.push(getInsightsEnergyChartColor('maintenance', isDark))
  }

  series.push({ name: '攝取 (kcal)', type: 'line', data: consumedData })
  strokeWidth.push(3)
  strokeDashArray.push(0)
  colors.push(getInsightsEnergyChartColor('consumed', isDark))

  series.push({ name: '計畫目標 (kcal)', type: 'line', data: targetData })
  strokeWidth.push(2)
  strokeDashArray.push(6)
  colors.push(getInsightsEnergyChartColor('planTarget', isDark))

  if (hasCalibratedLine) {
    series.push({
      name: '建議目標 (kcal)',
      type: 'line',
      data: daily.map((p) => p.calibrated_target_kcal),
    })
    strokeWidth.push(2)
    strokeDashArray.push(8)
    colors.push(getInsightsEnergyChartColor('calibrated', isDark))
  }

  const allValues = [
    ...collectFiniteValues(bmrData),
    ...collectFiniteValues(maintenanceData),
    ...collectFiniteValues(consumedData),
    ...collectFiniteValues(targetData),
    ...(hasCalibratedLine ? collectFiniteValues(daily.map((p) => p.calibrated_target_kcal)) : []),
  ]
  const yBounds = buildPaddedYAxisBounds(allValues, {
    emptyFallback: ENERGY_Y_FALLBACK,
    floorAtZero: false,
    paddingRatio: 0.15,
    minPadding: 80,
  })

  const gapAnnotations = buildGapAnnotations(ctx, dietGapRanges, isDark)

  const options: ApexOptions = {
    chart: { type: 'line' },
    colors,
    stroke: {
      width: strokeWidth,
      curve: 'smooth',
      dashArray: strokeDashArray,
    },
    markers: { size: 0, hover: { size: 4 } },
    annotations: gapAnnotations,
    legend: {
      position: 'top',
      markers: { size: 6, strokeWidth: 3, shape: 'line' },
      itemMargin: { horizontal: 10, vertical: 4 },
    },
    xaxis: buildInsightsXAxisOptions(daily.length),
    yaxis: {
      min: yBounds.min,
      max: yBounds.max,
      title: { text: '熱量 (kcal)' },
    },
    tooltip: buildInsightsTooltipOptions(ctx.dates),
  }

  return {
    categories: ctx.categories,
    series,
    options,
    finitePointCount: countFiniteEnergyPoints(daily),
  }
}

export interface InsightsWeightChartModel {
  categories: string[]
  series: ApexAxisChartSeries
  options: ApexOptions
  finitePointCount: number
}

export function buildWeightChartModel(
  daily: InsightsDailyPoint[],
  _meta: InsightsMeta,
  isDark: boolean,
): InsightsWeightChartModel {
  const ctx = buildInsightsChartContext(daily)

  const weightData = daily.map((p) => p.weight_kg)
  const projectedData = daily.map((p) => p.projected_weight_kg)

  const series: ApexAxisChartSeries = [
    {
      name: '實測體重 (kg)',
      type: 'line',
      data: weightData,
    },
    {
      name: '推估體重 (kg)',
      type: 'line',
      data: projectedData,
    },
  ]

  const allValues = [...collectFiniteValues(weightData), ...collectFiniteValues(projectedData)]
  const yBounds = buildPaddedYAxisBounds(allValues, {
    emptyFallback: WEIGHT_Y_FALLBACK,
    floorAtZero: false,
  })

  const projectedAnnotation = buildProjectedSpanAnnotation(ctx, daily, isDark)

  const options: ApexOptions = {
    stroke: { width: [3, 2], curve: 'smooth', dashArray: [0, 6] },
    markers: { size: [4, 0], hover: { size: 5 } },
    yaxis: {
      min: yBounds.min,
      max: yBounds.max,
      labels: { formatter: (val) => val.toFixed(1) },
      title: { text: '體重 (kg)' },
    },
    annotations: projectedAnnotation,
    legend: { position: 'top' },
    xaxis: buildInsightsXAxisOptions(daily.length),
    tooltip: {
      ...buildInsightsTooltipOptions(ctx.dates),
      y: {
        formatter: (val: number | null) => {
          if (val === null || val === undefined || Number.isNaN(val)) return '—'
          return `${val.toFixed(2)} kg`
        },
      },
    },
  }

  return {
    categories: ctx.categories,
    series,
    options,
    finitePointCount: countFiniteWeightPoints(daily),
  }
}
