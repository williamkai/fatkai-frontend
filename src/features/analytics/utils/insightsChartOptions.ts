import type { ApexAxisChartSeries, ApexOptions, ApexYAxis } from 'apexcharts'
import {
  INSIGHTS_CHART_SERIES_BMR_FLOOR,
  INSIGHTS_CHART_SERIES_CALIBRATED,
  INSIGHTS_CHART_SERIES_CONSUMED,
  INSIGHTS_CHART_SERIES_MAINTENANCE,
  INSIGHTS_CHART_SERIES_PLAN_TARGET,
} from '../constants/insightsDisplayLabels'
import { getInsightsEnergyChartColor } from '../constants/insightsEnergyChartColors'
import type {
  InsightsDailyPoint,
  InsightsGoalProgress,
  InsightsMeta,
  InsightsTdeeConfidence,
} from '../types'
import type { DietGapRange } from './dietGapsFromDaily'
import { buildPaddedYAxisBounds, collectFiniteValues } from './workoutTrendChartAxis'

const ENERGY_Y_FALLBACK = { min: 0, max: 3000 }
const WEIGHT_Y_FALLBACK = { min: 50, max: 100 }

/** 綜合分析趨勢圖字級（僅 insights 圖表使用，不影響 BaseChart 全站預設） */
const INSIGHTS_CHART_FONT = {
  axisTick: '13px',
  annotation: '12px',
  legend: '13px',
  yAxisTick: '13px',
  yAxisTitle: '13px',
  tooltip: '14px',
} as const

function mergeInsightsYAxis(yaxis: ApexYAxis): ApexYAxis {
  return {
    ...yaxis,
    labels: {
      ...yaxis.labels,
      style: {
        ...yaxis.labels?.style,
        fontSize: INSIGHTS_CHART_FONT.yAxisTick,
      },
    },
    title: yaxis.title
      ? {
          ...yaxis.title,
          style: {
            ...yaxis.title.style,
            fontSize: INSIGHTS_CHART_FONT.yAxisTitle,
          },
        }
      : undefined,
  }
}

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

function shouldUseYearInIsoDates(isoDates: string[]): boolean {
  if (isoDates.length === 0) return false
  if (isoDates.length > 90) return true
  const years = new Set(isoDates.map((d) => d.slice(0, 4)))
  return years.size > 1
}

/** 合併 daily、延伸推估與 ETA 日，供體重圖 X 軸 */
export function collectWeightChartIsoDates(
  daily: InsightsDailyPoint[],
  goalProgress: InsightsGoalProgress | null | undefined,
): string[] {
  const dateSet = new Set(daily.map((p) => p.target_date))
  if (goalProgress) {
    for (const point of goalProgress.projection_extension ?? []) {
      dateSet.add(point.target_date)
    }
    if (goalProgress.eta_date_from_weight) {
      dateSet.add(goalProgress.eta_date_from_weight)
    }
    if (goalProgress.eta_date_from_energy) {
      dateSet.add(goalProgress.eta_date_from_energy)
    }
  }
  return [...dateSet].sort()
}

export function buildChartContextFromIsoDates(isoDates: string[]): InsightsChartContext {
  const useYear = shouldUseYearInIsoDates(isoDates)
  return {
    dates: isoDates,
    categories: isoDates.map((d) => formatInsightsDateLabel(d, useYear)),
  }
}

export function hasGoalEtaEstimate(goalProgress: InsightsGoalProgress | null | undefined): boolean {
  if (!goalProgress || goalProgress.goal_status === 'reached') return false
  return Boolean(goalProgress.eta_date_from_weight ?? goalProgress.eta_date_from_energy)
}

function mergeChartAnnotations(
  ...parts: Array<ApexOptions['annotations'] | undefined>
): ApexOptions['annotations'] | undefined {
  const xaxis: NonNullable<ApexOptions['annotations']>['xaxis'] = []
  const yaxis: NonNullable<ApexOptions['annotations']>['yaxis'] = []
  for (const part of parts) {
    if (!part) continue
    if (part.xaxis) xaxis.push(...part.xaxis)
    if (part.yaxis) yaxis.push(...part.yaxis)
  }
  if (xaxis.length === 0 && yaxis.length === 0) return undefined
  return {
    xaxis: xaxis.length > 0 ? xaxis : undefined,
    yaxis: yaxis.length > 0 ? yaxis : undefined,
  }
}

function buildWeightGoalAnnotations(
  ctx: InsightsChartContext,
  goalProgress: InsightsGoalProgress,
  isDark: boolean,
): ApexOptions['annotations'] {
  const targetLineColor = isDark ? '#a78bfa' : '#7c3aed'
  const weightEtaColor = isDark ? '#34d399' : '#059669'
  const energyEtaColor = isDark ? '#fbbf24' : '#d97706'

  const yaxis: NonNullable<ApexOptions['annotations']>['yaxis'] = [
    {
      y: goalProgress.target_weight_kg,
      borderColor: targetLineColor,
      strokeDashArray: 4,
      label: {
        text: `目標 ${goalProgress.target_weight_kg.toFixed(1)} kg`,
        style: {
          fontSize: INSIGHTS_CHART_FONT.annotation,
          color: isDark ? '#c4b5fd' : '#6d28d9',
          background: 'transparent',
        },
      },
    },
  ]

  const xaxis: NonNullable<ApexOptions['annotations']>['xaxis'] = []
  if (goalProgress.goal_status === 'in_progress') {
    if (goalProgress.eta_date_from_weight) {
      const idx = findCategoryIndexByDate(ctx.dates, goalProgress.eta_date_from_weight)
      if (idx >= 0) {
        xaxis.push({
          x: ctx.categories[idx],
          borderColor: weightEtaColor,
          strokeDashArray: 4,
          label: {
            text: '達標日（實測）',
            orientation: 'vertical',
            style: {
              fontSize: INSIGHTS_CHART_FONT.annotation,
              color: weightEtaColor,
              background: 'transparent',
            },
          },
        })
      }
    }
    if (goalProgress.eta_date_from_energy) {
      const idx = findCategoryIndexByDate(ctx.dates, goalProgress.eta_date_from_energy)
      if (idx >= 0) {
        xaxis.push({
          x: ctx.categories[idx],
          borderColor: energyEtaColor,
          strokeDashArray: 6,
          label: {
            text: '達標日（熱量）',
            orientation: 'vertical',
            style: {
              fontSize: INSIGHTS_CHART_FONT.annotation,
              color: energyEtaColor,
              background: 'transparent',
            },
          },
        })
      }
    }
  }

  return { xaxis: xaxis.length > 0 ? xaxis : undefined, yaxis }
}

function buildWeightSeriesForDates(
  ctx: InsightsChartContext,
  daily: InsightsDailyPoint[],
  goalProgress: InsightsGoalProgress | null | undefined,
): { weightData: (number | null)[]; projectedData: (number | null)[] } {
  const weightByDate = new Map(daily.map((p) => [p.target_date, p.weight_kg]))
  const projectedByDate = new Map(daily.map((p) => [p.target_date, p.projected_weight_kg]))
  if (goalProgress) {
    for (const point of goalProgress.projection_extension ?? []) {
      projectedByDate.set(point.target_date, point.projected_weight_kg)
    }
  }
  const weightData = ctx.dates.map((iso) => weightByDate.get(iso) ?? null)
  const projectedData = ctx.dates.map((iso) => projectedByDate.get(iso) ?? null)
  return { weightData, projectedData }
}

/** 綜合分析圖表 X 軸（長區間隱藏刻度文字但保留 show 以支援 xaxis 註解） */
function buildInsightsXAxisOptions(pointCount: number): ApexOptions['xaxis'] {
  const compactLabels = pointCount > 60
  return {
    tickAmount: Math.min(8, Math.max(pointCount - 1, 1)),
    labels: {
      // 須保持 show: true，否則 category 軸的 xaxis 區間註解不渲染（apexcharts#1225）
      show: true,
      rotate: compactLabels ? 0 : -35,
      hideOverlappingLabels: true,
      trim: true,
      ...(compactLabels
        ? {
            formatter: () => '',
            style: { fontSize: '0px', colors: 'transparent' },
          }
        : { style: { fontSize: INSIGHTS_CHART_FONT.axisTick } }),
    },
  }
}

function buildInsightsTooltipOptions(dates: string[]): ApexOptions['tooltip'] {
  return {
    style: { fontSize: INSIGHTS_CHART_FONT.tooltip },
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
      // 單日缺口：x 與 x2 相同時 category 軸寬度趨近 0，延伸至下一格（最後一日除外）
      const xEndIdx = xStart === xEnd && xEnd < ctx.categories.length - 1 ? xEnd + 1 : xEnd
      return {
        x: ctx.categories[xStart],
        x2: ctx.categories[xEndIdx],
        fillColor: isDark ? 'rgba(113, 113, 122, 0.35)' : 'rgba(156, 163, 175, 0.32)',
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
            fontSize: INSIGHTS_CHART_FONT.annotation,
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

export interface InsightsChartLegendItem {
  name: string
  color: string
  dashed: boolean
  strokeWidth: number
}

export interface InsightsEnergyChartModel {
  categories: string[]
  series: ApexAxisChartSeries
  options: ApexOptions
  finitePointCount: number
  legendItems: InsightsChartLegendItem[]
}

export function buildEnergyChartModel(
  daily: InsightsDailyPoint[],
  dietGapRanges: DietGapRange[],
  tdeeConfidence: InsightsTdeeConfidence | null,
  isDark: boolean,
  goalProgress?: InsightsGoalProgress | null,
): InsightsEnergyChartModel {
  const ctx = buildInsightsChartContext(daily)
  const goalReached = goalProgress?.goal_status === 'reached'

  const consumedData = daily.map((p) => p.consumed_kcal)
  const targetData = daily.map((p) => p.target_kcal)
  const maintenanceData = daily.map((p) => p.formula_tdee_kcal)
  const bmrData = daily.map((p) => p.bmr_kcal)
  const showMaintenanceBand = hasMaintenanceBand(daily)

  const hasCalibratedLine =
    !goalReached &&
    tdeeConfidence !== null &&
    tdeeConfidence !== 'low' &&
    daily.some((p) => p.calibrated_target_kcal != null)

  const series: ApexAxisChartSeries = []
  const strokeWidth: number[] = []
  const strokeDashArray: number[] = []
  const colors: string[] = []
  const legendItems: InsightsChartLegendItem[] = []

  const pushEnergySeries = (
    name: string,
    data: (number | null)[],
    width: number,
    dash: number,
    colorKey: Parameters<typeof getInsightsEnergyChartColor>[0],
  ): void => {
    const color = getInsightsEnergyChartColor(colorKey, isDark)
    series.push({ name, type: 'line', data })
    strokeWidth.push(width)
    strokeDashArray.push(dash)
    colors.push(color)
    legendItems.push({
      name,
      color,
      dashed: dash > 0,
      strokeWidth: width,
    })
  }

  if (showMaintenanceBand) {
    pushEnergySeries(INSIGHTS_CHART_SERIES_BMR_FLOOR, bmrData, 2, 5, 'bmr')
    pushEnergySeries(INSIGHTS_CHART_SERIES_MAINTENANCE, maintenanceData, 2, 6, 'maintenance')
  } else {
    pushEnergySeries(INSIGHTS_CHART_SERIES_MAINTENANCE, maintenanceData, 2, 6, 'maintenance')
  }

  pushEnergySeries(INSIGHTS_CHART_SERIES_CONSUMED, consumedData, 3, 0, 'consumed')

  if (!goalReached) {
    pushEnergySeries(INSIGHTS_CHART_SERIES_PLAN_TARGET, targetData, 2, 6, 'planTarget')
  }

  if (hasCalibratedLine) {
    pushEnergySeries(
      INSIGHTS_CHART_SERIES_CALIBRATED,
      daily.map((p) => p.calibrated_target_kcal),
      2,
      8,
      'calibrated',
    )
  }

  const allValues = [
    ...collectFiniteValues(bmrData),
    ...collectFiniteValues(maintenanceData),
    ...collectFiniteValues(consumedData),
    ...(!goalReached ? collectFiniteValues(targetData) : []),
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
    chart: {
      type: 'line',
      animations: { enabled: false },
      events: {
        mounted: (chartContext) => {
          if (gapAnnotations) {
            chartContext.updateOptions({ annotations: gapAnnotations }, false, true)
          }
        },
      },
    },
    colors,
    stroke: {
      width: strokeWidth,
      curve: 'smooth',
      dashArray: strokeDashArray,
    },
    markers: { size: 0, hover: { size: 4 } },
    annotations: gapAnnotations,
    legend: { show: false },
    xaxis: buildInsightsXAxisOptions(daily.length),
    yaxis: mergeInsightsYAxis({
      min: yBounds.min,
      max: yBounds.max,
      title: { text: '熱量 (kcal)' },
    }),
    tooltip: buildInsightsTooltipOptions(ctx.dates),
  }

  return {
    categories: ctx.categories,
    series,
    options,
    finitePointCount: countFiniteEnergyPoints(daily),
    legendItems,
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
  goalProgress?: InsightsGoalProgress | null,
): InsightsWeightChartModel {
  const isoDates = collectWeightChartIsoDates(daily, goalProgress)
  const ctx = buildChartContextFromIsoDates(isoDates)
  const { weightData, projectedData } = buildWeightSeriesForDates(ctx, daily, goalProgress)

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

  const allValues = [
    ...collectFiniteValues(weightData),
    ...collectFiniteValues(projectedData),
    ...(goalProgress ? [goalProgress.target_weight_kg] : []),
  ]
  const yBounds = buildPaddedYAxisBounds(allValues, {
    emptyFallback: WEIGHT_Y_FALLBACK,
    floorAtZero: false,
  })

  const projectedAnnotation = buildProjectedSpanAnnotation(ctx, daily, isDark)
  const goalAnnotation = goalProgress
    ? buildWeightGoalAnnotations(ctx, goalProgress, isDark)
    : undefined
  const annotations = mergeChartAnnotations(projectedAnnotation, goalAnnotation)

  const measuredColor = isDark ? '#34d399' : '#10b981'
  const projectedColor = isDark ? '#818cf8' : '#6366f1'

  const options: ApexOptions = {
    chart: {
      type: 'line',
      animations: { enabled: false },
      events: {
        mounted: (chartContext) => {
          if (annotations) {
            chartContext.updateOptions({ annotations }, false, true)
          }
        },
      },
    },
    colors: [measuredColor, projectedColor],
    stroke: { width: [3, 2], curve: 'smooth', dashArray: [0, 6] },
    markers: {
      size: [4, 0],
      colors: [measuredColor],
      strokeColors: [measuredColor],
      strokeWidth: 2,
      hover: { size: 5 },
    },
    yaxis: mergeInsightsYAxis({
      min: yBounds.min,
      max: yBounds.max,
      labels: { formatter: (val) => val.toFixed(1) },
      title: { text: '體重 (kg)' },
    }),
    annotations,
    legend: { position: 'top', fontSize: INSIGHTS_CHART_FONT.legend },
    xaxis: buildInsightsXAxisOptions(isoDates.length),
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
    finitePointCount: ctx.dates.filter(
      (_date, index) => Number.isFinite(weightData[index]) || Number.isFinite(projectedData[index]),
    ).length,
  }
}
