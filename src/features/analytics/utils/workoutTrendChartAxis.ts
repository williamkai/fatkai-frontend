import type { ApexOptions } from 'apexcharts'
import type { ExerciseTrendChartModel, ExerciseTrendChartSeries, TrendMetricMode } from '../types'

export const WEIGHT_SERIES_NAME = '最大重量 (kg)'
export const VOLUME_SERIES_NAME = '總容量'

const PADDING_RATIO = 0.12
const MIN_PADDING = 5
const SINGLE_POINT_SPAN_FALLBACK = 10

const WEIGHT_FALLBACK_MAX = 100
const VOLUME_FALLBACK_MAX = 1000

export interface YAxisBounds {
  min: number
  max: number
}

export interface PaddedAxisConfig {
  paddingRatio?: number
  minPadding?: number
  singlePointSpanFallback?: number
  floorAtZero?: boolean
  emptyFallback?: YAxisBounds
}

export function collectFiniteValues(data: Array<number | null>): number[] {
  return data.filter((value): value is number => value !== null && Number.isFinite(value))
}

/** 依資料最低/最高值加對稱留白，讓區間內變化更直觀 */
export function buildPaddedYAxisBounds(values: number[], config?: PaddedAxisConfig): YAxisBounds {
  const paddingRatio = config?.paddingRatio ?? PADDING_RATIO
  const minPadding = config?.minPadding ?? MIN_PADDING
  const singlePointSpanFallback = config?.singlePointSpanFallback ?? SINGLE_POINT_SPAN_FALLBACK
  const floorAtZero = config?.floorAtZero ?? true
  const emptyFallback = config?.emptyFallback ?? { min: 0, max: WEIGHT_FALLBACK_MAX }

  if (values.length === 0) {
    return emptyFallback
  }

  const minVal = Math.min(...values)
  const maxVal = Math.max(...values)
  let span = maxVal - minVal
  if (span === 0) {
    span = Math.max(Math.abs(minVal) * 0.1, singlePointSpanFallback)
  }

  const padding = Math.max(span * paddingRatio, minPadding)
  let min = Math.floor(minVal - padding)
  let max = Math.ceil(maxVal + padding)

  if (floorAtZero && min < 0) {
    min = 0
  }
  if (min >= max) {
    max = min + 1
  }

  return { min, max }
}

export function buildWeightYAxisBounds(values: number[]): YAxisBounds {
  return buildPaddedYAxisBounds(values, {
    emptyFallback: { min: 0, max: WEIGHT_FALLBACK_MAX },
    floorAtZero: true,
  })
}

export function buildVolumeYAxisBounds(values: number[]): YAxisBounds {
  return buildPaddedYAxisBounds(values, {
    emptyFallback: { min: 0, max: VOLUME_FALLBACK_MAX },
    floorAtZero: true,
  })
}

function getSeriesValues(seriesList: ExerciseTrendChartSeries[], seriesName: string): number[] {
  const target = seriesList.find((item) => item.name === seriesName)
  if (!target) return []
  return collectFiniteValues(target.data)
}

export function buildWorkoutTrendChartOptions(
  chart: ExerciseTrendChartModel,
  mode: TrendMetricMode,
  yAxisTitle: string,
): ApexOptions {
  const baseXaxis = { title: { text: '日期' } }

  if (mode === 'both' && chart.series.length >= 2) {
    const weightValues = getSeriesValues(chart.series, WEIGHT_SERIES_NAME)
    const volumeValues = getSeriesValues(chart.series, VOLUME_SERIES_NAME)
    const weightBounds = buildWeightYAxisBounds(weightValues)
    const volumeBounds = buildVolumeYAxisBounds(volumeValues)

    return {
      xaxis: baseXaxis,
      yaxis: [
        {
          seriesName: WEIGHT_SERIES_NAME,
          title: { text: '重量 (kg)' },
          min: weightBounds.min,
          max: weightBounds.max,
        },
        {
          opposite: true,
          seriesName: VOLUME_SERIES_NAME,
          title: { text: '總容量' },
          min: volumeBounds.min,
          max: volumeBounds.max,
        },
      ],
    }
  }

  const isWeight = mode === 'weight'
  const seriesName = isWeight ? WEIGHT_SERIES_NAME : VOLUME_SERIES_NAME
  const values = getSeriesValues(chart.series, seriesName)
  const bounds = isWeight ? buildWeightYAxisBounds(values) : buildVolumeYAxisBounds(values)

  return {
    xaxis: baseXaxis,
    yaxis: [
      {
        title: { text: yAxisTitle },
        min: bounds.min,
        max: bounds.max,
      },
    ],
  }
}
