import { describe, expect, it } from 'vitest'
import type { ExerciseTrendChartModel } from '../types'
import {
  buildPaddedYAxisBounds,
  buildVolumeYAxisBounds,
  buildWeightYAxisBounds,
  buildWorkoutTrendChartOptions,
  collectFiniteValues,
  VOLUME_SERIES_NAME,
  WEIGHT_SERIES_NAME,
} from './workoutTrendChartAxis'

function createChart(): ExerciseTrendChartModel {
  return {
    partName: '胸',
    exerciseId: 7,
    exerciseName: '臥推',
    categories: ['2026-07-01', '2026-07-02'],
    series: [
      { name: WEIGHT_SERIES_NAME, data: [80, 82.5] },
      { name: VOLUME_SERIES_NAME, data: [1800, 2000] },
    ],
  }
}

describe('workoutTrendChartAxis', () => {
  it('只保留有限數值並提供空資料 fallback', () => {
    expect(collectFiniteValues([null, 1, Number.NaN, Number.POSITIVE_INFINITY, 3])).toEqual([1, 3])
    expect(buildWeightYAxisBounds([])).toEqual({ min: 0, max: 100 })
    expect(buildVolumeYAxisBounds([])).toEqual({ min: 0, max: 1000 })
  })

  it('單點與負值會保留視覺留白，並可選擇不以零為下限', () => {
    expect(buildPaddedYAxisBounds([50])).toEqual({ min: 45, max: 55 })
    expect(buildPaddedYAxisBounds([-20, -10])).toEqual({ min: 0, max: 1 })
    expect(
      buildPaddedYAxisBounds([-20, -10], {
        floorAtZero: false,
        minPadding: 2,
        paddingRatio: 0.1,
      }),
    ).toEqual({ min: -22, max: -8 })
  })

  it('雙指標模式建立左右兩軸，單指標模式只建立對應範圍', () => {
    const both = buildWorkoutTrendChartOptions(createChart(), 'both', '重量 / 容量')
    const weight = buildWorkoutTrendChartOptions(createChart(), 'weight', '重量 (kg)')

    expect(both.xaxis).toEqual({ title: { text: '日期' } })
    expect(both.yaxis).toEqual([
      expect.objectContaining({
        seriesName: WEIGHT_SERIES_NAME,
        title: { text: '重量 (kg)' },
      }),
      expect.objectContaining({
        opposite: true,
        seriesName: VOLUME_SERIES_NAME,
        title: { text: '總容量' },
      }),
    ])
    expect(weight.yaxis).toEqual([
      expect.objectContaining({
        min: 75,
        max: 88,
        title: { text: '重量 (kg)' },
      }),
    ])
  })
})
