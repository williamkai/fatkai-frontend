import { describe, expect, it } from 'vitest'
import {
  createEnergyBalanceInsightsResponse,
  createInsightsDaily,
  createInsightsGoalProgress,
} from '../test/fixtures'
import {
  buildChartContextFromIsoDates,
  buildEnergyChartModel,
  buildInsightsChartContext,
  buildWeightChartModel,
  collectWeightChartIsoDates,
  countFiniteEnergyPoints,
  countFiniteWeightPoints,
  formatInsightsDateLabel,
  hasGoalEtaEstimate,
  hasMaintenanceBand,
  shouldUseYearInChartLabels,
} from './insightsChartOptions'

describe('insightsChartOptions', () => {
  it('依資料長度與跨年狀態建立日期標籤 context', () => {
    const daily = [
      createInsightsDaily({ target_date: '2025-12-31' }),
      createInsightsDaily({ target_date: '2026-01-01' }),
    ]

    expect(shouldUseYearInChartLabels([])).toBe(false)
    expect(shouldUseYearInChartLabels(daily)).toBe(true)
    expect(formatInsightsDateLabel('2026-03-09', false)).toBe('3/9')
    expect(formatInsightsDateLabel('2026-03-09', true)).toBe('26/3/9')
    expect(buildInsightsChartContext(daily)).toEqual({
      dates: ['2025-12-31', '2026-01-01'],
      categories: ['25/12/31', '26/1/1'],
    })
    expect(buildChartContextFromIsoDates([])).toEqual({ dates: [], categories: [] })
  })

  it('體重圖日期會合併 daily、延伸推估與兩種 ETA，去重後排序', () => {
    const goalProgress = createInsightsGoalProgress({
      eta_date_from_weight: '2026-09-23',
      eta_date_from_energy: '2026-10-07',
      projection_extension: [
        { target_date: '2026-08-01', projected_weight_kg: 68 },
        { target_date: '2026-07-01', projected_weight_kg: 69 },
      ],
    })

    expect(
      collectWeightChartIsoDates(
        [createInsightsDaily({ target_date: '2026-07-01' })],
        goalProgress,
      ),
    ).toEqual(['2026-07-01', '2026-08-01', '2026-09-23', '2026-10-07'])
    expect(hasGoalEtaEstimate(goalProgress)).toBe(true)
    expect(hasGoalEtaEstimate({ ...goalProgress, goal_status: 'reached' })).toBe(false)
    expect(
      hasGoalEtaEstimate({
        ...goalProgress,
        eta_date_from_weight: null,
        eta_date_from_energy: null,
      }),
    ).toBe(false)
  })

  it('有限資料點與 maintenance band 以日期為單位判斷', () => {
    const daily = [
      createInsightsDaily(),
      createInsightsDaily({
        target_date: '2026-07-02',
        consumed_kcal: null,
        target_kcal: null,
        formula_tdee_kcal: null,
        bmr_kcal: null,
        weight_kg: null,
        projected_weight_kg: null,
      }),
    ]

    expect(hasMaintenanceBand(daily)).toBe(true)
    expect(countFiniteEnergyPoints(daily)).toBe(1)
    expect(countFiniteWeightPoints(daily)).toBe(1)
    expect(
      hasMaintenanceBand([createInsightsDaily({ bmr_kcal: 1800, formula_tdee_kcal: 1700 })]),
    ).toBe(false)
  })

  it('熱量圖依 maintenance、計畫與校正條件組合 series、圖例與缺口標記', () => {
    const daily = [
      createInsightsDaily(),
      createInsightsDaily({
        target_date: '2026-07-02',
        consumed_source: 'imputed',
        is_after_last_body: true,
      }),
    ]
    const model = buildEnergyChartModel(
      daily,
      [{ start: '2026-07-02', end: '2026-07-02', days: 1 }],
      'high',
      false,
      createInsightsGoalProgress(),
    )

    expect(model.categories).toEqual(['7/1', '7/2'])
    expect(model.series.map((series) => series.name)).toEqual([
      '基礎代謝',
      '維持熱量',
      '攝取',
      '計畫目標',
      '建議目標',
    ])
    expect(model.legendItems).toHaveLength(5)
    expect(model.finitePointCount).toBe(2)
    expect(model.options.annotations?.xaxis).toHaveLength(1)
    expect(model.options.yaxis).toEqual(
      expect.objectContaining({
        title: expect.objectContaining({ text: '熱量 (kcal)' }),
      }),
    )
  })

  it('達標後隱藏計畫與校正線，沒有 BMR band 時仍保留 maintenance', () => {
    const daily = [
      createInsightsDaily({
        bmr_kcal: null,
        calibrated_target_kcal: null,
      }),
    ]
    const model = buildEnergyChartModel(
      daily,
      [],
      'low',
      true,
      createInsightsGoalProgress({ goal_status: 'reached' }),
    )

    expect(model.series.map((series) => series.name)).toEqual(['維持熱量', '攝取'])
    expect(model.options.annotations).toBeUndefined()
  })

  it('體重圖以不同日期數判斷資料點，不把同日實測與推估誤算成兩點', () => {
    const response = createEnergyBalanceInsightsResponse()
    const oneDay = [createInsightsDaily()]
    const model = buildWeightChartModel(oneDay, response.meta, false)

    expect(model.categories).toEqual(['7/1'])
    expect(model.finitePointCount).toBe(1)
  })

  it('體重圖整合延伸推估、目標與 ETA annotations', () => {
    const response = createEnergyBalanceInsightsResponse()
    const daily = [
      createInsightsDaily(),
      createInsightsDaily({
        target_date: '2026-07-02',
        weight_kg: 69.8,
        projected_weight_kg: 69.7,
        is_after_last_body: true,
      }),
    ]
    const model = buildWeightChartModel(daily, response.meta, true, createInsightsGoalProgress())

    expect(model.categories).toEqual(['7/1', '7/2', '8/1', '9/23', '10/7'])
    expect(model.series.map((series) => series.name)).toEqual(['實測體重 (kg)', '推估體重 (kg)'])
    expect(model.finitePointCount).toBe(3)
    expect(model.options.annotations?.yaxis).toHaveLength(1)
    expect(model.options.annotations?.xaxis).toHaveLength(3)
  })
})
