import type { ApexOptions } from 'apexcharts'
import { describe, expect, it } from 'vitest'
import type { WeightTrendDaily, WeightTrendWeekly } from '../types'
import {
  buildWeightTrendChartModel,
  buildWeightTrendWeeklyChartModel,
} from './weightTrendChartOptions'

function daily(overrides: Partial<WeightTrendDaily> = {}): WeightTrendDaily {
  return {
    record_date: '2026-07-01',
    weight: 70,
    trend: 69.8,
    avg_7d: null,
    deviation: null,
    flag: null,
    low_confidence: true,
    ...overrides,
  }
}

function weekly(overrides: Partial<WeightTrendWeekly> = {}): WeightTrendWeekly {
  return {
    week_start: '2026-07-06',
    avg: 70,
    change_kg: null,
    change_pct: null,
    count: 4,
    low_confidence: false,
    min: 69.5,
    max: 70.5,
    ...overrides,
  }
}

function formatY(options: ApexOptions, value: number | null | undefined): string {
  const tooltipY = options.tooltip?.y
  if (!tooltipY || Array.isArray(tooltipY) || !tooltipY.formatter) {
    throw new Error('Missing weight tooltip formatter')
  }
  const formatter = tooltipY.formatter as (value: number | null | undefined) => string
  return formatter(value)
}

function formatX(options: ApexOptions, index?: number, withOptions = true): string {
  const formatter = options.tooltip?.x?.formatter
  if (!formatter) throw new Error('Missing date tooltip formatter')
  const formatDate = formatter as (value: number, opts?: { dataPointIndex?: number }) => string
  return formatDate(0, withOptions ? { dataPointIndex: index } : undefined)
}

function formatAxis(options: ApexOptions, value: number): string | string[] {
  const axis = options.yaxis
  if (!axis || Array.isArray(axis) || !axis.labels?.formatter) {
    throw new Error('Missing weight axis formatter')
  }
  return axis.labels.formatter(value)
}

describe('weightTrendChartOptions', () => {
  it('保留缺紀錄日的 null，只在水分波動日標記實測值，並計算可畫圖的實測點數', () => {
    const model = buildWeightTrendChartModel(
      [
        daily(),
        daily({ record_date: '2026-07-02', weight: null, trend: 69.8 }),
        daily({
          record_date: '2026-07-03',
          weight: 71.5,
          trend: 70,
          flag: 'likely_water_fluctuation',
        }),
      ],
      false,
    )

    expect(model.categories).toEqual(['7/1', '7/2', '7/3'])
    expect(model.series).toEqual([
      { name: '趨勢體重 (kg)', type: 'line', data: [69.8, 69.8, 70] },
      { name: '實測體重 (kg)', type: 'line', data: [70, null, 71.5] },
      { name: '可能是水分波動', type: 'line', data: [null, null, 71.5] },
    ])
    expect(model.measuredPointCount).toBe(2)
    expect(model.options.yaxis).toMatchObject({ min: 64, max: 77 })
    expect(model.options.stroke).toMatchObject({ width: [3.5, 0, 0] })
    expect(model.options.markers).toMatchObject({ size: [0, 3, 6] })
    expect(model.options.colors).toEqual(['#6366f1', '#34d399', '#f59e0b'])
    expect(model.options.xaxis?.tickAmount).toBe(2)
  })

  it('跨年加上年份、暗色使用對應配色，軸範圍同時包含實測與趨勢', () => {
    const model = buildWeightTrendChartModel(
      [
        daily({ record_date: '2025-12-31', weight: 60, trend: 80 }),
        daily({ record_date: '2026-01-01', weight: 70, trend: null }),
      ],
      true,
    )

    expect(model.categories).toEqual(['25/12/31', '26/1/1'])
    expect(model.options.yaxis).toMatchObject({ min: 55, max: 85 })
    expect(model.options.colors).toEqual(['#818cf8', '#6ee7b7', '#fbbf24'])
    expect(formatAxis(model.options, 69.85)).toBe('69.8')
    expect(formatX(model.options, 1)).toBe('2026-01-01')
    expect(formatX(model.options)).toBe('2025-12-31')
    expect(formatX(model.options, undefined, false)).toBe('2025-12-31')
    expect(formatX(model.options, 99)).toBe('')
  })

  it.each([{ records: [] }, { records: [daily({ weight: null, trend: null })] }])(
    '無有效體重時採用 fallback 軸範圍與至少一格刻度',
    ({ records }: { records: WeightTrendDaily[] }) => {
      const model = buildWeightTrendChartModel(records, false)

      expect(model.measuredPointCount).toBe(0)
      expect(model.options.yaxis).toMatchObject({ min: 50, max: 100 })
      expect(model.options.xaxis?.tickAmount).toBe(1)
    },
  )

  it.each([
    { value: 70.126, expected: '70.13 kg' },
    { value: 0, expected: '0.00 kg' },
    { value: null, expected: '—' },
    { value: undefined, expected: '—' },
    { value: Number.NaN, expected: '—' },
  ])('實測 tooltip 將 $value 顯示為 $expected', ({ value, expected }) => {
    expect(formatY(buildWeightTrendChartModel([], false).options, value)).toBe(expected)
  })

  it('長區間最多八格刻度，週圖保留無法與上週比較的缺值', () => {
    const records = Array.from(
      { length: 10 },
      (_, index: number): WeightTrendWeekly =>
        weekly({
          week_start: `2026-07-${String(index + 1).padStart(2, '0')}`,
          change_kg: index === 0 ? null : -0.5,
        }),
    )
    const model = buildWeightTrendWeeklyChartModel(records, false)

    expect(model.comparablePointCount).toBe(9)
    expect(model.series).toEqual([
      { name: '與上週平均差 (kg)', type: 'bar', data: [null, ...Array<number>(9).fill(-0.5)] },
    ])
    expect(model.categories).toHaveLength(10)
    expect(model.options.xaxis?.tickAmount).toBe(8)
    expect(model.options.colors).toEqual(['#6366f1'])
    expect(
      buildWeightTrendChartModel(
        records.map((record) => daily({ record_date: record.week_start })),
        false,
      ).options.xaxis?.tickAmount,
    ).toBe(8)
  })

  it('週圖跨年標籤與完整週 tooltip 保留日期，空資料不產生比較點', () => {
    const model = buildWeightTrendWeeklyChartModel(
      [
        weekly({ week_start: '2025-12-29', change_kg: 0.5 }),
        weekly({ week_start: '2026-01-05', change_kg: 0 }),
      ],
      true,
    )

    expect(model.categories).toEqual(['25/12/29', '26/1/5'])
    expect(model.comparablePointCount).toBe(2)
    expect(model.options.colors).toEqual(['#818cf8'])
    expect(formatX(model.options, 1)).toBe('2026-01-05 起的一週')
    expect(formatX(model.options)).toBe('2025-12-29 起的一週')
    expect(formatX(model.options, undefined, false)).toBe('2025-12-29 起的一週')
    expect(formatX(model.options, 99)).toBe(' 起的一週')
    expect(formatAxis(model.options, -0.54)).toBe('-0.5')

    const empty = buildWeightTrendWeeklyChartModel([], false)
    expect(empty.categories).toEqual([])
    expect(empty.series[0]?.data).toEqual([])
    expect(empty.comparablePointCount).toBe(0)
    expect(empty.options.xaxis?.tickAmount).toBe(1)
  })

  it.each([
    { value: 0.126, expected: '+0.13 kg' },
    { value: -0.126, expected: '-0.13 kg' },
    { value: 0, expected: '0.00 kg' },
    { value: null, expected: '—' },
    { value: undefined, expected: '—' },
    { value: Number.NaN, expected: '—' },
  ])('週變化 tooltip 將 $value 顯示為 $expected', ({ value, expected }) => {
    expect(formatY(buildWeightTrendWeeklyChartModel([], false).options, value)).toBe(expected)
  })
})
