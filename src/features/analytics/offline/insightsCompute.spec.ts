import { describe, expect, it } from 'vitest'
import { roundHalfUp } from '@/core/utils/numeric'
import {
  accumulateDayBalance,
  applyCalibratedTargetToDaily,
  applyCanComputeEnergy,
  applyTdeeVerdictCode,
  buildConsumedMaps,
  buildDailyPoints,
  buildEta,
  buildGoalProgress,
  buildGoalProjectionExtension,
  buildLocfSeries,
  buildMeta,
  buildProgressRatio,
  buildRates,
  buildTdeeCalibration,
  buildVerdict,
  calibrationConfidence,
  calibrationNoteCode,
  clampProjectedTowardTarget,
  computeDayPoint,
  computeEnergyBalanceInsights,
  displayEtaWeeks,
  effectiveRateTowardGoalKgPerWeek,
  etaDate,
  etaDurationWeeks,
  goalProjectionEndDate,
  goalStatus,
  iterCalendarDays,
  projectedWeightFromBalance,
  remainingKg,
  resolveDayConsumed,
  resolveEffectiveWindow,
  summarizeEnergy,
  summarizeEnergyTrack,
  summarizeMeasuredSpan,
  summarizeReference,
  summarizeWeight,
  sumBalanceAfterLastBody,
  verdictForGoal,
} from './insightsCompute'
import type { DietLogMirrorRecord } from '@/features/diet-log/offline/types'
import type { BodyMetricMirrorRecord } from '@/features/body-metric/offline/types'
import type { DietAnalyticsDailyRow, InsightsDailyPoint } from '../types'

function bodyRow(overrides: Partial<BodyMetricMirrorRecord> = {}): BodyMetricMirrorRecord {
  return {
    clientUuid: 'bm-1',
    serverId: 1,
    recordDate: '2026-07-10',
    weight: 70,
    height: 175,
    bodyFat: null,
    activityLevel: null,
    bmr: 1650,
    tdee: 2000,
    targetCalories: 1800,
    goalType: 'cut',
    calorieOffset: -200,
    syncStatus: 'synced',
    ...overrides,
  }
}

function dietDaily(overrides: Partial<DietAnalyticsDailyRow> = {}): DietAnalyticsDailyRow {
  return {
    target_date: '2026-07-10',
    total_calories: 1700,
    total_protein: 100,
    total_fat: 50,
    total_carbohydrates: 150,
    total_sodium: 2000,
    ...overrides,
  }
}

describe('iterCalendarDays', () => {
  it('產生含首尾的曆日陣列', () => {
    expect(iterCalendarDays('2026-07-01', '2026-07-03')).toEqual([
      '2026-07-01',
      '2026-07-02',
      '2026-07-03',
    ])
  })

  it('end < start 時回傳空陣列', () => {
    expect(iterCalendarDays('2026-07-03', '2026-07-01')).toEqual([])
  })

  it('單日區間回傳該日一筆', () => {
    expect(iterCalendarDays('2026-07-01', '2026-07-01')).toEqual(['2026-07-01'])
  })
})

describe('resolveEffectiveWindow', () => {
  it('有體態紀錄時 effectiveStart 取查詢起日與第一筆體態日較晚者', () => {
    const window = resolveEffectiveWindow('2026-07-01', '2026-07-31', [
      bodyRow({ recordDate: '2026-07-10' }),
    ])

    expect(window.effectiveStart).toBe('2026-07-10')
    expect(window.effectiveEnd).toBe('2026-07-31')
    expect(window.effectiveCalendarDays).toBe(22)
    expect(window.firstBodyDate).toBe('2026-07-10')
    expect(window.lastBodyDate).toBe('2026-07-10')
  })

  it('沒有體態紀錄時 effectiveStart 就是查詢起日', () => {
    const window = resolveEffectiveWindow('2026-07-01', '2026-07-31', [])

    expect(window.effectiveStart).toBe('2026-07-01')
    expect(window.firstBodyDate).toBeNull()
    expect(window.lastBodyDate).toBeNull()
    expect(window.canComputeEnergy).toBe(false)
  })

  it('daysAfterLastBody：effectiveEnd 晚於 lastBodyDate 的天數（不含 lastBodyDate 當天）', () => {
    const window = resolveEffectiveWindow('2026-07-01', '2026-07-15', [
      bodyRow({ recordDate: '2026-07-10' }),
    ])

    expect(window.daysAfterLastBody).toBe(5) // 7/11~7/15
  })

  it('effectiveEnd 等於 lastBodyDate 時 daysAfterLastBody 為 0', () => {
    const window = resolveEffectiveWindow('2026-07-01', '2026-07-10', [
      bodyRow({ recordDate: '2026-07-10' }),
    ])

    expect(window.daysAfterLastBody).toBe(0)
  })

  it('canCompareWeight 需要至少 2 筆體態紀錄', () => {
    expect(resolveEffectiveWindow('2026-07-01', '2026-07-31', [bodyRow()]).canCompareWeight).toBe(
      false,
    )
    expect(
      resolveEffectiveWindow('2026-07-01', '2026-07-31', [
        bodyRow({ clientUuid: 'a', recordDate: '2026-07-01' }),
        bodyRow({ clientUuid: 'b', recordDate: '2026-07-10' }),
      ]).canCompareWeight,
    ).toBe(true)
  })
})

describe('buildLocfSeries', () => {
  it('沿用 recordDate <= day 的最後一筆體態，target_calories 優先於 tdee', () => {
    const locf = buildLocfSeries(
      [bodyRow({ recordDate: '2026-07-10', targetCalories: 1800, tdee: 2000 })],
      iterCalendarDays('2026-07-10', '2026-07-12'),
    )

    expect(locf.get('2026-07-10')?.targetKcal).toBe(1800)
    expect(locf.get('2026-07-11')?.targetKcal).toBe(1800) // 沿用 7/10 那筆
    expect(locf.get('2026-07-12')?.targetKcal).toBe(1800)
  })

  it('target_calories 為 0 是合法值，不 fallback 成 tdee', () => {
    const locf = buildLocfSeries(
      [bodyRow({ recordDate: '2026-07-10', targetCalories: 0, tdee: 2000 })],
      ['2026-07-10'],
    )

    expect(locf.get('2026-07-10')?.targetKcal).toBe(0)
  })

  it('target_calories 為 null 時 fallback 成 tdee', () => {
    const locf = buildLocfSeries(
      [bodyRow({ recordDate: '2026-07-10', targetCalories: null, tdee: 2000 })],
      ['2026-07-10'],
    )

    expect(locf.get('2026-07-10')?.targetKcal).toBe(2000)
  })

  it('day 早於第一筆體態日時沒有 entry', () => {
    const locf = buildLocfSeries(
      [bodyRow({ recordDate: '2026-07-10' })],
      iterCalendarDays('2026-07-08', '2026-07-10'),
    )

    expect(locf.has('2026-07-08')).toBe(false)
    expect(locf.has('2026-07-09')).toBe(false)
    expect(locf.has('2026-07-10')).toBe(true)
  })

  it('多筆體態依序切換 LOCF 來源', () => {
    const locf = buildLocfSeries(
      [
        bodyRow({ clientUuid: 'a', recordDate: '2026-07-01', targetCalories: 1800 }),
        bodyRow({ clientUuid: 'b', recordDate: '2026-07-15', targetCalories: 1900 }),
      ],
      iterCalendarDays('2026-07-01', '2026-07-20'),
    )

    expect(locf.get('2026-07-14')?.targetKcal).toBe(1800)
    expect(locf.get('2026-07-15')?.targetKcal).toBe(1900)
    expect(locf.get('2026-07-20')?.targetKcal).toBe(1900)
  })

  it('沒有體態或沒有天數時回傳空 Map', () => {
    expect(buildLocfSeries([], ['2026-07-01']).size).toBe(0)
    expect(buildLocfSeries([bodyRow()], []).size).toBe(0)
  })
})

describe('applyCanComputeEnergy', () => {
  it('有效區間每天都有 target_kcal 時為 true', () => {
    const days = iterCalendarDays('2026-07-10', '2026-07-12')
    const locf = buildLocfSeries([bodyRow({ recordDate: '2026-07-10' })], days)
    const window = resolveEffectiveWindow('2026-07-10', '2026-07-12', [
      bodyRow({ recordDate: '2026-07-10' }),
    ])

    const result = applyCanComputeEnergy(window, days, locf)

    expect(result.canComputeEnergy).toBe(true)
  })

  it('任一天缺 LOCF entry 時為 false', () => {
    const days = iterCalendarDays('2026-07-08', '2026-07-12')
    const locf = buildLocfSeries([bodyRow({ recordDate: '2026-07-10' })], days) // 7/8,7/9 沒有 entry
    const window = resolveEffectiveWindow('2026-07-08', '2026-07-12', [
      bodyRow({ recordDate: '2026-07-10' }),
    ])

    const result = applyCanComputeEnergy(window, days, locf)

    expect(result.canComputeEnergy).toBe(false)
  })

  it('firstBodyDate 為 null（完全沒體態）時為 false', () => {
    const days = iterCalendarDays('2026-07-01', '2026-07-05')
    const window = resolveEffectiveWindow('2026-07-01', '2026-07-05', [])

    const result = applyCanComputeEnergy(window, days, new Map())

    expect(result.canComputeEnergy).toBe(false)
  })

  it('effectiveDays 為空時原樣回傳 window（不動 canComputeEnergy）', () => {
    const window = resolveEffectiveWindow('2026-07-05', '2026-07-01', [])
    const result = applyCanComputeEnergy(window, [], new Map())
    expect(result).toBe(window)
  })
})

describe('buildConsumedMaps', () => {
  it('只收有效區間內的飲食日加總，並計算平均', () => {
    const window = resolveEffectiveWindow('2026-07-10', '2026-07-31', [
      bodyRow({ recordDate: '2026-07-10' }),
    ])
    const maps = buildConsumedMaps(
      [
        dietDaily({ target_date: '2026-07-10', total_calories: 1700 }),
        dietDaily({ target_date: '2026-07-11', total_calories: 1900 }),
        dietDaily({ target_date: '2026-07-05', total_calories: 9999 }), // 區間外，不計
      ],
      window,
    )

    expect(maps.dietRecordedDays).toBe(2)
    expect(maps.avgConsumedKcal).toBe(1800)
    expect(maps.consumedByDate.get('2026-07-05')).toBeUndefined()
  })

  it('沒有任何紀錄時平均為 null', () => {
    const window = resolveEffectiveWindow('2026-07-10', '2026-07-31', [
      bodyRow({ recordDate: '2026-07-10' }),
    ])
    const maps = buildConsumedMaps([], window)

    expect(maps.avgConsumedKcal).toBeNull()
    expect(maps.dietRecordedDays).toBe(0)
  })
})

function dailyPoint(overrides: Partial<InsightsDailyPoint> = {}): InsightsDailyPoint {
  return {
    target_date: '2026-07-10',
    consumed_kcal: 1700,
    consumed_source: 'recorded',
    target_kcal: 1800,
    target_body_record_date: '2026-07-10',
    is_after_last_body: false,
    balance_kcal: -100,
    weight_kg: 70,
    projected_weight_kg: 70,
    formula_tdee_kcal: 2000,
    bmr_kcal: 1650,
    calibrated_target_kcal: null,
    ...overrides,
  }
}

describe('sumBalanceAfterLastBody', () => {
  it('只加總 lastBodyDate 之後、且 consumed/formula_tdee 皆有值的日子', () => {
    const daily = [
      dailyPoint({ target_date: '2026-07-10', consumed_kcal: 2000, formula_tdee_kcal: 2000 }), // == lastBodyDate，不計
      dailyPoint({ target_date: '2026-07-11', consumed_kcal: 2200, formula_tdee_kcal: 2000 }), // +200
      dailyPoint({ target_date: '2026-07-12', consumed_kcal: null, formula_tdee_kcal: 2000 }), // 缺值不計
      dailyPoint({ target_date: '2026-07-13', consumed_kcal: 1800, formula_tdee_kcal: 2000 }), // -200
    ]

    expect(sumBalanceAfterLastBody(daily, '2026-07-10')).toBe(0)
  })
})

describe('projectedWeightFromBalance', () => {
  it('錨定體重 + 熱量差/7700，四捨五入到 2 位', () => {
    expect(projectedWeightFromBalance(70, 7700)).toBe(71)
    expect(projectedWeightFromBalance(70, -3850)).toBe(69.5)
  })
})

describe('resolveDayConsumed', () => {
  function dailyRow(overrides: Partial<DietAnalyticsDailyRow> = {}): DietAnalyticsDailyRow {
    return {
      target_date: '2026-07-10',
      total_calories: 1700,
      total_protein: 0,
      total_fat: 0,
      total_carbohydrates: 0,
      total_sodium: 0,
      ...overrides,
    }
  }

  it('有紀錄時回傳 recorded 來源', () => {
    const window = resolveEffectiveWindow('2026-07-10', '2026-07-10', [])
    const maps = buildConsumedMaps([dailyRow()], window)

    expect(resolveDayConsumed('2026-07-10', maps, 1800)).toEqual([1700, 'recorded'])
  })

  it('沒紀錄但有平均值且 targetKcal 有值時回傳 imputed 來源', () => {
    const window = resolveEffectiveWindow('2026-07-10', '2026-07-11', [])
    const maps = buildConsumedMaps([dailyRow()], window)

    expect(resolveDayConsumed('2026-07-11', maps, 1800)).toEqual([1700, 'imputed'])
  })

  it('沒紀錄且 targetKcal 為 null 時回傳 [null, null]', () => {
    const window = resolveEffectiveWindow('2026-07-10', '2026-07-11', [])
    const maps = buildConsumedMaps([dailyRow()], window)

    expect(resolveDayConsumed('2026-07-11', maps, null)).toEqual([null, null])
  })

  it('完全沒有攝取紀錄時回傳 [null, null]', () => {
    const window = resolveEffectiveWindow('2026-07-10', '2026-07-10', [])
    const maps = buildConsumedMaps([], window)

    expect(resolveDayConsumed('2026-07-10', maps, 1800)).toEqual([null, null])
  })
})

describe('accumulateDayBalance', () => {
  const window = {
    ...resolveEffectiveWindow('2026-07-01', '2026-07-31', []),
    canComputeEnergy: true,
  }
  const emptyConsumedMaps = {
    consumedByDate: new Map<string, number>(),
    avgConsumedKcal: null,
    dietRecordedDays: 0,
    dietImputedDays: 0,
  }

  it('day <= lastBodyDate：用 startWeight 當錨點累加，不進 after 累積', () => {
    const ctx = {
      consumedMaps: emptyConsumedMaps,
      bodyByDate: new Map<string, BodyMetricMirrorRecord>(),
      window,
      lastBodyDate: '2026-07-15',
      startWeight: 70,
      lastMeasuredWeight: 68,
    }

    const [projected, cumVsMaint, cumAfter] = accumulateDayBalance(
      '2026-07-10',
      2200,
      2000,
      ctx,
      0,
      0,
    )

    expect(cumVsMaint).toBe(200)
    expect(cumAfter).toBe(0)
    expect(projected).toBe(projectedWeightFromBalance(70, 200))
  })

  it('day > lastBodyDate：改用 lastMeasuredWeight 當錨點，只累加 after 部分', () => {
    const ctx = {
      consumedMaps: emptyConsumedMaps,
      bodyByDate: new Map<string, BodyMetricMirrorRecord>(),
      window,
      lastBodyDate: '2026-07-15',
      startWeight: 70,
      lastMeasuredWeight: 68,
    }

    const [projected, cumVsMaint, cumAfter] = accumulateDayBalance(
      '2026-07-20',
      2200,
      2000,
      ctx,
      500,
      0,
    )

    expect(cumVsMaint).toBe(700) // 全域累積仍持續加
    expect(cumAfter).toBe(200)
    expect(projected).toBe(projectedWeightFromBalance(68, 200))
  })

  it('canComputeEnergy=false 時 projected 一律為 null', () => {
    const ctx = {
      consumedMaps: emptyConsumedMaps,
      bodyByDate: new Map<string, BodyMetricMirrorRecord>(),
      window: { ...window, canComputeEnergy: false },
      lastBodyDate: null,
      startWeight: 70,
      lastMeasuredWeight: null,
    }

    const [projected] = accumulateDayBalance('2026-07-10', 2200, 2000, ctx, 0, 0)

    expect(projected).toBeNull()
  })

  it('consumedKcal 或 formulaTdeeKcal 缺值時不累加，projected 仍用既有累積值計算', () => {
    const ctx = {
      consumedMaps: emptyConsumedMaps,
      bodyByDate: new Map<string, BodyMetricMirrorRecord>(),
      window,
      lastBodyDate: null,
      startWeight: 70,
      lastMeasuredWeight: null,
    }

    const [projected, cumVsMaint] = accumulateDayBalance('2026-07-10', null, 2000, ctx, 500, 0)

    expect(cumVsMaint).toBe(500)
    expect(projected).toBe(projectedWeightFromBalance(70, 500))
  })
})

describe('computeDayPoint', () => {
  function bodyRow(overrides: Partial<BodyMetricMirrorRecord> = {}): BodyMetricMirrorRecord {
    return {
      clientUuid: 'bm-1',
      serverId: 1,
      recordDate: '2026-07-10',
      weight: 70,
      height: 175,
      bodyFat: null,
      activityLevel: null,
      bmr: 1650,
      tdee: 2000,
      targetCalories: 1800,
      goalType: 'cut',
      calorieOffset: -200,
      syncStatus: 'synced',
      ...overrides,
    }
  }

  it('組出完整一天的資料列，balance_kcal = consumed - target', () => {
    const window = {
      ...resolveEffectiveWindow('2026-07-01', '2026-07-31', []),
      canComputeEnergy: true,
    }
    const ctx = {
      consumedMaps: {
        consumedByDate: new Map([['2026-07-10', 2200]]),
        avgConsumedKcal: 2200,
        dietRecordedDays: 1,
        dietImputedDays: 0,
      },
      bodyByDate: new Map([['2026-07-10', bodyRow({ recordDate: '2026-07-10', weight: 70 })]]),
      window,
      lastBodyDate: '2026-07-10',
      startWeight: 70,
      lastMeasuredWeight: 70,
    }
    const snap = {
      targetKcal: 2000,
      formulaTdeeKcal: 2000,
      targetBodyRecordDate: '2026-07-10',
      bmrKcal: 1650,
    }

    const [point] = computeDayPoint('2026-07-10', snap, ctx, 0, 0)

    expect(point.consumed_kcal).toBe(2200)
    expect(point.consumed_source).toBe('recorded')
    expect(point.balance_kcal).toBe(200)
    expect(point.weight_kg).toBe(70)
    expect(point.is_after_last_body).toBe(false)
    expect(point.formula_tdee_kcal).toBe(2000)
    expect(point.bmr_kcal).toBe(1650)
    expect(point.calibrated_target_kcal).toBeNull()
  })

  it('沒有 LOCF snapshot 時 target/formula/bmr 皆為 null，balance 也為 null', () => {
    const window = {
      ...resolveEffectiveWindow('2026-07-01', '2026-07-31', []),
      canComputeEnergy: true,
    }
    const ctx = {
      consumedMaps: {
        consumedByDate: new Map<string, number>(),
        avgConsumedKcal: null,
        dietRecordedDays: 0,
        dietImputedDays: 0,
      },
      bodyByDate: new Map<string, BodyMetricMirrorRecord>(),
      window,
      lastBodyDate: null,
      startWeight: null,
      lastMeasuredWeight: null,
    }

    const [point] = computeDayPoint('2026-07-01', undefined, ctx, 0, 0)

    expect(point.target_kcal).toBeNull()
    expect(point.formula_tdee_kcal).toBeNull()
    expect(point.bmr_kcal).toBeNull()
    expect(point.balance_kcal).toBeNull()
    expect(point.consumed_kcal).toBeNull()
  })
})

describe('buildDailyPoints', () => {
  function bodyRow(overrides: Partial<BodyMetricMirrorRecord> = {}): BodyMetricMirrorRecord {
    return {
      clientUuid: 'bm-1',
      serverId: 1,
      recordDate: '2026-07-01',
      weight: 70,
      height: 175,
      bodyFat: null,
      activityLevel: null,
      bmr: 1650,
      tdee: 2000,
      targetCalories: 1800,
      goalType: 'cut',
      calorieOffset: -200,
      syncStatus: 'synced',
      ...overrides,
    }
  }

  it('端到端組出有效區間逐日資料，含兩段式錨定推估體重', () => {
    const bodyLogs = [bodyRow({ recordDate: '2026-07-01', weight: 70 })]
    let window = resolveEffectiveWindow('2026-07-01', '2026-07-05', bodyLogs)
    const days = iterCalendarDays(window.effectiveStart, window.effectiveEnd)
    const locf = buildLocfSeries(bodyLogs, days)
    window = applyCanComputeEnergy(window, days, locf)
    const dietRows: DietAnalyticsDailyRow[] = [
      {
        target_date: '2026-07-01',
        total_calories: 2200,
        total_protein: 0,
        total_fat: 0,
        total_carbohydrates: 0,
        total_sodium: 0,
      },
      {
        target_date: '2026-07-02',
        total_calories: 1800,
        total_protein: 0,
        total_fat: 0,
        total_carbohydrates: 0,
        total_sodium: 0,
      },
    ]
    const consumedMaps = buildConsumedMaps(dietRows, window)

    const points = buildDailyPoints(window, locf, consumedMaps, bodyLogs)

    expect(points).toHaveLength(5)
    expect(points.map((p) => p.target_date)).toEqual([
      '2026-07-01',
      '2026-07-02',
      '2026-07-03',
      '2026-07-04',
      '2026-07-05',
    ])
    expect(points[0]?.weight_kg).toBe(70)
    expect(points[0]?.is_after_last_body).toBe(false) // lastBodyDate 是 7/1 本身，7/1 不晚於它
  })

  it('is_after_last_body 只在晚於 lastBodyDate 的日子才是 true', () => {
    const bodyLogs = [bodyRow({ recordDate: '2026-07-01', weight: 70 })]
    let window = resolveEffectiveWindow('2026-07-01', '2026-07-03', bodyLogs)
    const days = iterCalendarDays(window.effectiveStart, window.effectiveEnd)
    const locf = buildLocfSeries(bodyLogs, days)
    window = applyCanComputeEnergy(window, days, locf)
    const consumedMaps = buildConsumedMaps([], window)

    const points = buildDailyPoints(window, locf, consumedMaps, bodyLogs)

    expect(points[0]?.is_after_last_body).toBe(false) // 2026-07-01 本身
    expect(points[1]?.is_after_last_body).toBe(true) // 2026-07-02
    expect(points[2]?.is_after_last_body).toBe(true) // 2026-07-03
  })
})

describe('buildMeta', () => {
  it('組裝 meta 各欄位，coverage = dietRecordedDays / effectiveCalendarDays', () => {
    const bodyLogs = [bodyRow({ recordDate: '2026-07-10' })]
    const window = resolveEffectiveWindow('2026-07-01', '2026-07-10', bodyLogs) // effective 7/10~7/10，1天
    const consumedMaps = {
      consumedByDate: new Map([['2026-07-10', 1700]]),
      avgConsumedKcal: 1700,
      dietRecordedDays: 1,
      dietImputedDays: 0,
    }

    const meta = buildMeta(
      { start_date: '2026-07-01', end_date: '2026-07-10' },
      window,
      consumedMaps,
      'cut',
    )

    expect(meta.effective_start_date).toBe('2026-07-10')
    expect(meta.effective_calendar_days).toBe(1)
    expect(meta.diet_coverage_ratio).toBe(1)
    expect(meta.body_record_count).toBe(1)
    expect(meta.goal_type).toBe('cut')
  })

  it('effectiveCalendarDays 為 0 時 coverage 為 null', () => {
    const window = resolveEffectiveWindow('2026-07-10', '2026-07-01', []) // end < start
    const consumedMaps = {
      consumedByDate: new Map<string, number>(),
      avgConsumedKcal: null,
      dietRecordedDays: 0,
      dietImputedDays: 0,
    }

    const meta = buildMeta(
      { start_date: '2026-07-10', end_date: '2026-07-01' },
      window,
      consumedMaps,
      'maintain',
    )

    expect(meta.diet_coverage_ratio).toBeNull()
  })
})

describe('summarizeEnergyTrack／summarizeEnergy', () => {
  it('recorded 軌只算 consumed_source=recorded 的日子', () => {
    const daily = [
      dailyPoint({
        consumed_source: 'recorded',
        consumed_kcal: 2000,
        target_kcal: 1800,
        balance_kcal: 200,
        formula_tdee_kcal: 2100,
      }),
      dailyPoint({
        consumed_source: 'imputed',
        consumed_kcal: 1900,
        target_kcal: 1800,
        balance_kcal: 100,
        formula_tdee_kcal: 2100,
      }),
    ]

    const recorded = summarizeEnergyTrack(daily, false)
    const adjusted = summarizeEnergyTrack(daily, true)

    expect(recorded?.days_included).toBe(1)
    expect(recorded?.avg_balance_per_day).toBe(200)
    expect(adjusted?.days_included).toBe(2)
    expect(adjusted?.avg_balance_per_day).toBe(150)
  })

  it('total_balance_vs_maintenance 只累加有 formula_tdee_kcal 的日子', () => {
    const daily = [
      dailyPoint({
        consumed_kcal: 2000,
        target_kcal: 1800,
        balance_kcal: 200,
        formula_tdee_kcal: 2100,
      }),
      dailyPoint({
        consumed_kcal: 2000,
        target_kcal: 1800,
        balance_kcal: 200,
        formula_tdee_kcal: null,
      }),
    ]

    const track = summarizeEnergyTrack(daily, true)

    expect(track?.total_maintenance_kcal).toBe(2100)
    expect(track?.total_balance_vs_maintenance_kcal).toBe(-100) // 只有第一天 2000-2100
  })

  it('沒有任何符合條件的日子時回傳 null', () => {
    expect(summarizeEnergyTrack([dailyPoint({ balance_kcal: null })], true)).toBeNull()
  })

  it('summarizeEnergy 同時回傳 recorded／adjusted 兩軌', () => {
    const daily = [dailyPoint({ consumed_source: 'recorded' })]
    const summary = summarizeEnergy(daily)

    expect(summary.recorded).not.toBeNull()
    expect(summary.adjusted).not.toBeNull()
  })
})

describe('summarizeWeight', () => {
  it('canCompareWeight 為 false（少於 2 筆體態）時回傳 null', () => {
    const window = resolveEffectiveWindow('2026-07-01', '2026-07-31', [bodyRow()])
    expect(summarizeWeight(window, [], [bodyRow()])).toBeNull()
  })

  it('沒有延伸區（daysAfterLastBody=0）時 projected = last_measured', () => {
    const bodyLogs = [
      bodyRow({ clientUuid: 'a', recordDate: '2026-07-01', weight: 72 }),
      bodyRow({ clientUuid: 'b', recordDate: '2026-07-10', weight: 70 }),
    ]
    const window = resolveEffectiveWindow('2026-07-01', '2026-07-10', bodyLogs)

    const weight = summarizeWeight(window, [], bodyLogs)

    expect(weight?.projected_weight_kg).toBe(70)
    expect(weight?.measured_change_kg).toBe(-2)
    expect(weight?.measured_span_days).toBe(9)
    expect(weight?.full_span_days).toBe(9)
  })

  it('有延伸區時 projected = last_measured + 延伸區熱量差/7700', () => {
    const bodyLogs = [
      bodyRow({ clientUuid: 'a', recordDate: '2026-07-01', weight: 72 }),
      bodyRow({ clientUuid: 'b', recordDate: '2026-07-10', weight: 70 }),
    ]
    const window = resolveEffectiveWindow('2026-07-01', '2026-07-15', bodyLogs)
    const daily = [
      dailyPoint({ target_date: '2026-07-12', consumed_kcal: 2200, formula_tdee_kcal: 2000 }), // +200
      dailyPoint({ target_date: '2026-07-13', consumed_kcal: 1900, formula_tdee_kcal: 2000 }), // -100
    ]

    const weight = summarizeWeight(window, daily, bodyLogs)

    expect(weight?.projected_weight_kg).toBe(projectedWeightFromBalance(70, 100))
    expect(weight?.full_span_days).toBe(14)
  })
})

describe('延伸區攝取未知時不輸出投影', () => {
  const bodyLogs = [
    bodyRow({ clientUuid: 'a', recordDate: '2026-07-01', weight: 72 }),
    bodyRow({ clientUuid: 'b', recordDate: '2026-07-10', weight: 70 }),
  ]

  it('summarizeWeight：延伸區有 consumed 為 null 的日子 → projected 為 null，實測變化保留', () => {
    const window = resolveEffectiveWindow('2026-07-01', '2026-07-15', bodyLogs)
    const daily = [
      dailyPoint({ target_date: '2026-07-12', consumed_kcal: null, formula_tdee_kcal: 2000 }),
      dailyPoint({ target_date: '2026-07-13', consumed_kcal: null, formula_tdee_kcal: 2000 }),
    ]

    const weight = summarizeWeight(window, daily, bodyLogs)

    expect(weight?.projected_weight_kg).toBeNull()
    expect(weight?.projected_change_kg).toBeNull()
    expect(weight?.measured_change_kg).toBe(-2)
  })

  it('accumulateDayBalance：延伸區當日 consumed 為 null → projected 為 null', () => {
    const ctx = {
      consumedMaps: {
        consumedByDate: new Map<string, number>(),
        avgConsumedKcal: null,
        dietRecordedDays: 0,
        dietImputedDays: 0,
      },
      bodyByDate: new Map<string, BodyMetricMirrorRecord>(),
      window: { ...resolveEffectiveWindow('2026-07-01', '2026-07-31', []), canComputeEnergy: true },
      lastBodyDate: '2026-07-15',
      startWeight: 70,
      lastMeasuredWeight: 68,
    }

    const [projected] = accumulateDayBalance('2026-07-20', null, 2000, ctx, 0, 0)

    expect(projected).toBeNull()
  })

  it('buildGoalProgress：weight 無投影時回傳 null', () => {
    const weight = {
      ...summarizeWeightFixture(),
      projected_weight_kg: null,
      projected_change_kg: null,
    }
    const window = {
      ...resolveEffectiveWindow('2026-07-01', '2026-07-15', []),
      effectiveEnd: '2026-07-15',
    }

    expect(buildGoalProgress('cut', 65, weight, window)).toBeNull()
  })
})

describe('summarizeReference', () => {
  it('estimated_change_kg = total_balance_vs_maintenance_kcal / 7700，delta 跟 projected_change 比較', () => {
    const energy = summarizeEnergy([
      dailyPoint({
        consumed_kcal: 2200,
        target_kcal: 1800,
        balance_kcal: 400,
        formula_tdee_kcal: 2000,
        consumed_source: 'recorded',
      }),
    ])
    const weight = { ...summarizeWeightFixture(), projected_change_kg: 0.5 }

    const reference = summarizeReference(energy, weight)

    expect(reference.recorded?.estimated_change_kg).toBe(roundHalfUp(200 / 7700, 2))
    expect(reference.recorded?.delta_kg).toBe(roundHalfUp(0.5 - 200 / 7700, 2))
  })

  it('energy track 為 null 時對應 reference track 也是 null', () => {
    const reference = summarizeReference({ recorded: null, adjusted: null }, null)
    expect(reference.recorded).toBeNull()
    expect(reference.adjusted).toBeNull()
  })

  it('weight 為 null 時 delta_kg 為 null（但仍能算 estimated_change_kg）', () => {
    const energy = summarizeEnergy([
      dailyPoint({
        consumed_kcal: 2200,
        target_kcal: 1800,
        balance_kcal: 400,
        formula_tdee_kcal: 2000,
        consumed_source: 'recorded',
      }),
    ])

    const reference = summarizeReference(energy, null)

    expect(reference.recorded?.delta_kg).toBeNull()
    expect(reference.recorded?.estimated_change_kg).not.toBeNull()
  })
})

function summarizeWeightFixture() {
  return {
    first_body_date: '2026-07-01',
    last_body_date: '2026-07-10',
    start_weight_kg: 72,
    last_measured_weight_kg: 70,
    measured_change_kg: -2,
    projected_weight_kg: 70,
    projected_change_kg: -2,
    measured_span_days: 9,
    full_span_days: 9,
  }
}

describe('summarizeMeasuredSpan', () => {
  const weight = {
    ...summarizeWeightFixture(),
    first_body_date: '2026-07-01',
    last_body_date: '2026-07-10',
  }

  it('半開區間 [first, last) 排除 last_body_date 當天', () => {
    const daily = [
      dailyPoint({
        target_date: '2026-07-01',
        target_kcal: 2000,
        formula_tdee_kcal: 2000,
        consumed_kcal: 2000,
        consumed_source: 'recorded',
      }),
      dailyPoint({
        target_date: '2026-07-09',
        target_kcal: 2000,
        formula_tdee_kcal: 2000,
        consumed_kcal: 2100,
        consumed_source: 'recorded',
      }),
      dailyPoint({
        target_date: '2026-07-10',
        target_kcal: 2000,
        formula_tdee_kcal: 2000,
        consumed_kcal: 9999,
        consumed_source: 'recorded',
      }), // 末日不計
    ]

    const result = summarizeMeasuredSpan(daily, weight)

    expect(result?.totalConsumedKcal).toBe(4100) // 2000+2100，不含末日 9999
    expect(result?.recordedDays).toBe(2)
  })

  it('半開區間內任一天缺 target_kcal 時回傳 null', () => {
    const daily = [
      dailyPoint({
        target_date: '2026-07-05',
        target_kcal: null,
        consumed_source: 'recorded',
        consumed_kcal: 2000,
      }),
    ]

    expect(summarizeMeasuredSpan(daily, weight)).toBeNull()
  })

  it('沒有任何 recorded 日時回傳 null（全是 imputed 不夠）', () => {
    const daily = [
      dailyPoint({
        target_date: '2026-07-05',
        target_kcal: 2000,
        formula_tdee_kcal: 2000,
        consumed_kcal: 2000,
        consumed_source: 'imputed',
      }),
    ]

    expect(summarizeMeasuredSpan(daily, weight)).toBeNull()
  })

  it('offsetPerDay 為 target_kcal - formula_tdee_kcal 的平均，沒有 formula_tdee 時為 null', () => {
    const daily = [
      dailyPoint({
        target_date: '2026-07-05',
        target_kcal: 1800,
        formula_tdee_kcal: 2000,
        consumed_kcal: 2000,
        consumed_source: 'recorded',
      }),
    ]

    expect(summarizeMeasuredSpan(daily, weight)?.offsetPerDay).toBe(-200)
  })
})

describe('calibrationConfidence', () => {
  it('measuredSpanDays <= 0 時為 low', () => {
    expect(calibrationConfidence(10, 0)).toBe('low')
  })

  it('recordedDays>=14 且覆蓋率>=0.8 時為 high', () => {
    expect(calibrationConfidence(16, 20)).toBe('high') // 0.8
    expect(calibrationConfidence(13, 20)).not.toBe('high') // 天數不足
  })

  it('recordedDays>=7 且覆蓋率>=0.5 時為 medium', () => {
    expect(calibrationConfidence(7, 14)).toBe('medium') // 0.5
    expect(calibrationConfidence(6, 14)).toBe('low')
  })

  it('都不滿足時為 low', () => {
    expect(calibrationConfidence(3, 20)).toBe('low')
  })
})

describe('calibrationNoteCode', () => {
  it('confidence 為 low 時一律 TDEE_CALIBRATION_LOW_CONFIDENCE', () => {
    expect(calibrationNoteCode('low', 500)).toBe('TDEE_CALIBRATION_LOW_CONFIDENCE')
  })

  it('tdeeDelta 為 null 時 TDEE_CALIBRATION_UNAVAILABLE', () => {
    expect(calibrationNoteCode('high', null)).toBe('TDEE_CALIBRATION_UNAVAILABLE')
  })

  it('超過門檻 200 時 HIGHER/LOWER_THAN_FORMULA，門檻內 ALIGNED', () => {
    expect(calibrationNoteCode('high', 201)).toBe('TDEE_HIGHER_THAN_FORMULA')
    expect(calibrationNoteCode('high', -201)).toBe('TDEE_LOWER_THAN_FORMULA')
    expect(calibrationNoteCode('high', 200)).toBe('TDEE_ALIGNED_WITH_FORMULA')
    expect(calibrationNoteCode('high', 0)).toBe('TDEE_ALIGNED_WITH_FORMULA')
  })
})

describe('buildTdeeCalibration', () => {
  it('canCompareWeight 為 false 時回傳 null', () => {
    const window = {
      ...resolveEffectiveWindow('2026-07-01', '2026-07-10', []),
      canCompareWeight: false,
    }
    expect(buildTdeeCalibration(window, summarizeWeightFixture(), [], new Map())).toBeNull()
  })

  it('weight 為 null 時回傳 null', () => {
    const window = {
      ...resolveEffectiveWindow('2026-07-01', '2026-07-10', []),
      canCompareWeight: true,
    }
    expect(buildTdeeCalibration(window, null, [], new Map())).toBeNull()
  })

  it('完整案例：由實測體重變化與半開區間攝取反推 TDEE', () => {
    const window = {
      ...resolveEffectiveWindow('2026-07-01', '2026-07-10', []),
      canCompareWeight: true,
    }
    const weight = {
      ...summarizeWeightFixture(),
      first_body_date: '2026-07-01',
      last_body_date: '2026-07-10',
      measured_change_kg: -1,
      measured_span_days: 9,
    }
    // 半開區間 7/1~7/9（9 天），每天 target=2000, formula_tdee=2000, consumed=1800（皆 recorded）
    const daily = Array.from({ length: 9 }, (_, i) =>
      dailyPoint({
        target_date: `2026-07-0${i + 1}`,
        target_kcal: 2000,
        formula_tdee_kcal: 2000,
        consumed_kcal: 1800,
        consumed_source: 'recorded' as const,
      }),
    )
    const locf = new Map([
      [
        '2026-07-10',
        {
          targetKcal: 2000,
          formulaTdeeKcal: 2000,
          targetBodyRecordDate: '2026-07-10',
          bmrKcal: 1600,
        },
      ],
    ])

    const calibration = buildTdeeCalibration(window, weight, daily, locf)

    // total_target=18000, formula_tdee_per_day=2000
    expect(calibration?.formula_tdee_per_day).toBe(2000)
    // actual_expenditure = 16200 - (-1 * 7700) = 16200+7700=23900; /9 天 = 2655.56
    expect(calibration?.actual_tdee_per_day).toBe(roundHalfUp(23900 / 9, 2))
    expect(calibration?.locf_bmr_kcal).toBe(1600)
    // recordedDays=9, measuredSpanDays=9 → coverage=1.0；recordedDays<14 所以不到 high，medium 門檻 recordedDays>=7 且 coverage>=0.5 成立
    expect(calibration?.confidence).toBe('medium')
  })
})

describe('buildTdeeCalibration：熱量目標 offset', () => {
  it('公式準確且有 −500 offset 時，差異為 0，不誤判為高於公式', () => {
    const window = {
      ...resolveEffectiveWindow('2026-07-01', '2026-07-10', []),
      canCompareWeight: true,
    }
    const weight = {
      ...summarizeWeightFixture(),
      first_body_date: '2026-07-01',
      last_body_date: '2026-07-10',
      measured_change_kg: 0,
      measured_span_days: 9,
    }
    // 公式 TDEE 2500、目標 2000（offset −500），實際吃 2500 且體重不變 → 實際消耗 = 公式
    const daily = Array.from({ length: 9 }, (_, i) =>
      dailyPoint({
        target_date: `2026-07-0${i + 1}`,
        target_kcal: 2000,
        formula_tdee_kcal: 2500,
        consumed_kcal: 2500,
        consumed_source: 'recorded' as const,
      }),
    )
    const locf = new Map([
      [
        '2026-07-10',
        {
          targetKcal: 2000,
          formulaTdeeKcal: 2500,
          targetBodyRecordDate: '2026-07-10',
          bmrKcal: 1600,
        },
      ],
    ])

    const calibration = buildTdeeCalibration(window, weight, daily, locf)

    expect(calibration?.formula_tdee_per_day).toBe(2500)
    expect(calibration?.actual_tdee_per_day).toBe(2500)
    expect(calibration?.tdee_delta_per_day).toBe(0)
    expect(calibration?.calibration_note_code).not.toBe('TDEE_HIGHER_THAN_FORMULA')
  })
})

describe('applyCalibratedTargetToDaily', () => {
  it('把校正後目標寫入每一筆 daily，不改動原陣列', () => {
    const daily = [
      dailyPoint({ calibrated_target_kcal: null }),
      dailyPoint({ calibrated_target_kcal: null }),
    ]

    const result = applyCalibratedTargetToDaily(daily, 2100)

    expect(result.every((p) => p.calibrated_target_kcal === 2100)).toBe(true)
    expect(daily[0]?.calibrated_target_kcal).toBeNull()
  })
})

describe('remainingKg', () => {
  it('cut：projected - target；bulk：target - projected；maintain：絕對差', () => {
    expect(remainingKg('cut', 65, 70)).toBe(5)
    expect(remainingKg('bulk', 75, 70)).toBe(5)
    expect(remainingKg('maintain', 70, 72)).toBe(2)
    expect(remainingKg('maintain', 70, 68)).toBe(2)
  })
})

describe('goalStatus', () => {
  it('cut：projected <= target 視為 reached', () => {
    expect(goalStatus('cut', 65, 65)).toBe('reached')
    expect(goalStatus('cut', 65, 64)).toBe('reached')
    expect(goalStatus('cut', 65, 66)).toBe('in_progress')
  })

  it('bulk：projected >= target 視為 reached', () => {
    expect(goalStatus('bulk', 75, 75)).toBe('reached')
    expect(goalStatus('bulk', 75, 76)).toBe('reached')
    expect(goalStatus('bulk', 75, 74)).toBe('in_progress')
  })

  it('maintain：差距 < 0.1 視為 reached', () => {
    expect(goalStatus('maintain', 70, 70.05)).toBe('reached')
    expect(goalStatus('maintain', 70, 70.2)).toBe('in_progress')
  })

  it('maintain：差距剛好 0.1（浮點 0.0999…）不算 reached，對齊後端 Decimal', () => {
    expect(goalStatus('maintain', 70, 70.1)).toBe('in_progress')
    expect(goalStatus('maintain', 70, 69.9)).toBe('in_progress')
  })
})

describe('effectiveRateTowardGoalKgPerWeek', () => {
  it('cut 需要負的速率才算朝目標前進', () => {
    expect(effectiveRateTowardGoalKgPerWeek('cut', 70, 65, -0.5)).toBe(0.5)
    expect(effectiveRateTowardGoalKgPerWeek('cut', 70, 65, 0.5)).toBeNull()
  })

  it('bulk 需要正的速率才算朝目標前進', () => {
    expect(effectiveRateTowardGoalKgPerWeek('bulk', 70, 75, 0.5)).toBe(0.5)
    expect(effectiveRateTowardGoalKgPerWeek('bulk', 70, 75, -0.5)).toBeNull()
  })

  it('maintain 依 projected 與 target 的相對位置決定方向', () => {
    expect(effectiveRateTowardGoalKgPerWeek('maintain', 72, 70, -0.5)).toBe(0.5) // 高於目標，需要減
    expect(effectiveRateTowardGoalKgPerWeek('maintain', 68, 70, 0.5)).toBe(0.5) // 低於目標，需要增
  })

  it('maintain 且 projected 剛好等於 target 時回傳 null', () => {
    expect(effectiveRateTowardGoalKgPerWeek('maintain', 70, 70, 0.5)).toBeNull()
  })
})

describe('etaDurationWeeks／displayEtaWeeks／etaDate', () => {
  it('已達標時回傳 null', () => {
    expect(etaDurationWeeks('cut', 5, -1, 'reached', 65, 65)).toBeNull()
  })

  it('速率為 null/0 或 remaining<=0 時回傳 null', () => {
    expect(etaDurationWeeks('cut', 5, null, 'in_progress', 70, 65)).toBeNull()
    expect(etaDurationWeeks('cut', 5, 0, 'in_progress', 70, 65)).toBeNull()
    expect(etaDurationWeeks('cut', 0, -1, 'in_progress', 70, 65)).toBeNull()
  })

  it('方向不符（effectiveRate 為 null）時回傳 null', () => {
    expect(etaDurationWeeks('cut', 5, 1, 'in_progress', 70, 65)).toBeNull() // cut 但速率是正的
  })

  it('happy path：remaining / effectiveRate', () => {
    expect(etaDurationWeeks('cut', 5, -0.5, 'in_progress', 70, 65)).toBe(10)
  })

  it('displayEtaWeeks 四捨五入到 2 位', () => {
    expect(displayEtaWeeks(10)).toBe(10)
    expect(displayEtaWeeks(null)).toBeNull()
    expect(displayEtaWeeks(1.005)).toBe(roundHalfUp(1.005, 2))
  })

  it('etaDate 用 ROUND_CEILING：週數轉天數無條件進位', () => {
    expect(etaDate('2026-07-01', 1)).toBe('2026-07-08') // 7天整
    expect(etaDate('2026-07-01', 1 / 7)).toBe('2026-07-02') // 剛好 1 天
    expect(etaDate('2026-07-01', 1.01)).toBe(addDaysToYmdTest('2026-07-01', 8)) // 7.07 天 ceil 為 8
    expect(etaDate('2026-07-01', null)).toBeNull()
  })

  it('etaDate 先去浮點雜訊再進位：29/7 週 ×7 浮點為 29.000000000000004，仍應是剛好 29 天', () => {
    expect(etaDate('2026-07-01', 29 / 7)).toBe(addDaysToYmdTest('2026-07-01', 29))
  })
})

describe('buildEta', () => {
  it('分別用 rateWeight／rateEnergy 算出兩軌的 ETA 週數與日期', () => {
    const [weeksWeight, weeksEnergy, dateWeight, dateEnergy] = buildEta(
      'cut',
      5,
      -0.5,
      -1,
      'in_progress',
      70,
      65,
      '2026-07-01',
    )

    expect(weeksWeight).toBe(10)
    expect(weeksEnergy).toBe(5)
    expect(dateWeight).not.toBeNull()
    expect(dateEnergy).not.toBeNull()
  })
})

describe('buildProgressRatio', () => {
  const weight = summarizeWeightFixture() // start=72, projected=70

  it('cut 且 start > target 時計算進度比例', () => {
    expect(buildProgressRatio('cut', 65, weight, 70)).toBe(roundHalfUp((72 - 70) / (72 - 65), 4))
  })

  it('bulk 且 start < target 時計算進度比例', () => {
    expect(buildProgressRatio('bulk', 75, weight, 70)).toBe(roundHalfUp((70 - 72) / (75 - 72), 4))
  })

  it('方向不符或 maintain 時回傳 null', () => {
    expect(buildProgressRatio('cut', 80, weight, 70)).toBeNull() // start(72) 不大於 target(80)
    expect(buildProgressRatio('maintain', 70, weight, 70)).toBeNull()
  })
})

describe('buildRates', () => {
  it('span_days <= 0 時對應速率為 null', () => {
    const weight = { ...summarizeWeightFixture(), measured_span_days: 0, full_span_days: 0 }
    expect(buildRates(weight, 0)).toEqual([null, null])
  })

  it('happy path：變化量 / (天數/7)', () => {
    const weight = {
      ...summarizeWeightFixture(),
      measured_change_kg: -1,
      measured_span_days: 7,
      projected_change_kg: -2,
      full_span_days: 14,
    }
    const [rateWeight, rateEnergy] = buildRates(weight, -2)
    expect(rateWeight).toBe(-1)
    expect(rateEnergy).toBe(-1)
  })

  it('速率去浮點雜訊：0.1kg／1 天 ×7 浮點為 0.7000000000000001，應為 0.7', () => {
    const weight = {
      ...summarizeWeightFixture(),
      measured_change_kg: 0.1,
      measured_span_days: 1,
      full_span_days: 1,
    }
    expect(buildRates(weight, 0.1)).toEqual([0.7, 0.7])
  })
})

describe('clampProjectedTowardTarget', () => {
  it('cut 不得低於目標，bulk 不得高於目標，maintain 不 clamp', () => {
    expect(clampProjectedTowardTarget('cut', 65, 63)).toBe(65)
    expect(clampProjectedTowardTarget('cut', 65, 67)).toBe(67)
    expect(clampProjectedTowardTarget('bulk', 75, 77)).toBe(75)
    expect(clampProjectedTowardTarget('bulk', 75, 73)).toBe(73)
    expect(clampProjectedTowardTarget('maintain', 70, 68)).toBe(68)
  })
})

describe('goalProjectionEndDate', () => {
  it('沒有 ETA 日期時用 180 天 cap', () => {
    expect(goalProjectionEndDate('2026-01-01', null, null)).toBe(
      addDaysToYmdTest('2026-01-01', 180),
    )
  })

  it('ETA 早於 180 天 cap 時取較早者', () => {
    expect(goalProjectionEndDate('2026-01-01', '2026-01-10', null)).toBe('2026-01-10')
    expect(goalProjectionEndDate('2026-01-01', null, '2026-01-05')).toBe('2026-01-05')
  })

  it('結果早於或等於 effectiveEnd 時回傳 null', () => {
    expect(goalProjectionEndDate('2026-01-10', '2026-01-05', null)).toBeNull()
  })
})

describe('buildGoalProjectionExtension', () => {
  const window = {
    ...resolveEffectiveWindow('2026-07-01', '2026-07-10', []),
    effectiveEnd: '2026-07-10',
  }

  it('已達標時回傳空陣列', () => {
    expect(buildGoalProjectionExtension('cut', 65, 'reached', -1, 70, window, null, null)).toEqual(
      [],
    )
  })

  it('速率為 null/0 時回傳空陣列', () => {
    expect(
      buildGoalProjectionExtension('cut', 65, 'in_progress', null, 70, window, null, null),
    ).toEqual([])
    expect(
      buildGoalProjectionExtension('cut', 65, 'in_progress', 0, 70, window, null, null),
    ).toEqual([])
  })

  it('方向不符（effectiveRate 為 null）時回傳空陣列', () => {
    expect(
      buildGoalProjectionExtension('cut', 65, 'in_progress', 1, 70, window, null, null),
    ).toEqual([])
  })

  it('happy path：線性外插直到達標或 180 天上限，並 clamp 不超過目標', () => {
    const points = buildGoalProjectionExtension(
      'cut',
      65,
      'in_progress',
      -3.5,
      70,
      window,
      null,
      null,
    )

    expect(points[0]?.target_date).toBe('2026-07-11')
    expect(points[0]?.projected_weight_kg).toBe(roundHalfUp(70 + (-3.5 * 1) / 7, 2))
    // 每週掉 3.5kg，5kg 差距，理論上 10 天內就會 clamp 到 65 觸發跳出
    expect(points[points.length - 1]?.projected_weight_kg).toBe(65)
    expect(points.length).toBeLessThan(15)
  })

  it('外插斜率用原始 rateEnergyKgPerWeek（含正負號），不是 effectiveRate 的絕對值', () => {
    // maintain 情境：projected 高於 target，需要下降；rate 給負值（方向正確）
    const maintainWindow = { ...window }
    const points = buildGoalProjectionExtension(
      'maintain',
      70,
      'in_progress',
      -7,
      72,
      maintainWindow,
      null,
      null,
    )

    // 第一天 outcome = 72 + (-7 * 1)/7 = 71，不是用絕對值算成反方向
    expect(points[0]?.projected_weight_kg).toBe(71)
  })
})

describe('buildGoalProgress', () => {
  it('整合所有子函式，組出完整 goal_progress', () => {
    const weight = {
      first_body_date: '2026-07-01',
      last_body_date: '2026-07-08',
      start_weight_kg: 72,
      last_measured_weight_kg: 70,
      measured_change_kg: -2,
      projected_weight_kg: 68,
      projected_change_kg: -4,
      measured_span_days: 7,
      full_span_days: 14,
    }
    const window = {
      ...resolveEffectiveWindow('2026-07-01', '2026-07-15', []),
      effectiveEnd: '2026-07-15',
    }

    const progress = buildGoalProgress('cut', 65, weight, window)

    expect(progress).not.toBeNull()
    expect(progress?.goal_status).toBe('in_progress')
    expect(progress?.remaining_kg).toBe(3) // 68 - 65
    expect(progress?.rate_from_weight_kg_per_week).toBe(roundHalfUp(-2 / (7 / 7), 4))
    expect(progress?.rate_from_energy_kg_per_week).toBe(roundHalfUp(-4 / (14 / 7), 4))
    expect(progress?.eta_weeks_from_weight).not.toBeNull()
    expect(progress?.projection_extension?.length).toBeGreaterThan(0)
  })
})

function addDaysToYmdTest(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number) as [number, number, number]
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + days)
  const year = dt.getFullYear()
  const month = String(dt.getMonth() + 1).padStart(2, '0')
  const day = String(dt.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

describe('verdictForGoal', () => {
  it('cut：<=0 為 on_track，>50 為 off_track，介於中間為 mixed', () => {
    expect(verdictForGoal('cut', 0)).toEqual({ status: 'on_track', code: 'CUT_DEFICIT_OK' })
    expect(verdictForGoal('cut', 51)).toEqual({ status: 'off_track', code: 'CUT_SURPLUS' })
    expect(verdictForGoal('cut', 30)).toEqual({ status: 'mixed', code: 'CUT_NEAR_MAINTENANCE' })
  })

  it('bulk：>=0 為 on_track，<-50 為 off_track，介於中間為 mixed', () => {
    expect(verdictForGoal('bulk', 0)).toEqual({ status: 'on_track', code: 'BULK_SURPLUS_OK' })
    expect(verdictForGoal('bulk', -51)).toEqual({ status: 'off_track', code: 'BULK_DEFICIT' })
    expect(verdictForGoal('bulk', -30)).toEqual({ status: 'mixed', code: 'BULK_NEAR_MAINTENANCE' })
  })

  it('maintain：|avg|<=100 為 on_track，否則 mixed', () => {
    expect(verdictForGoal('maintain', 100)).toEqual({
      status: 'on_track',
      code: 'MAINTAIN_BALANCED',
    })
    expect(verdictForGoal('maintain', 101)).toEqual({ status: 'mixed', code: 'MAINTAIN_DRIFT' })
  })
})

describe('applyTdeeVerdictCode', () => {
  const baseVerdict = { status: 'on_track' as const, code: 'CUT_DEFICIT_OK' as const }

  it('status 為 insufficient_data 時不疊加，原樣回傳', () => {
    const verdict = { status: 'insufficient_data' as const, code: 'INSUFFICIENT_ENERGY' as const }
    expect(
      applyTdeeVerdictCode(verdict, { confidence: 'high', tdee_delta_per_day: 300 } as never),
    ).toBe(verdict)
  })

  it('沒有 tdee_calibration 或 confidence 為 low 時不疊加', () => {
    expect(applyTdeeVerdictCode(baseVerdict, null)).toBe(baseVerdict)
    expect(
      applyTdeeVerdictCode(baseVerdict, { confidence: 'low', tdee_delta_per_day: 300 } as never),
    ).toBe(baseVerdict)
  })

  it('tdee_delta_per_day 為 null 時不疊加', () => {
    expect(
      applyTdeeVerdictCode(baseVerdict, { confidence: 'high', tdee_delta_per_day: null } as never),
    ).toBe(baseVerdict)
  })

  it('超過門檻時覆蓋 code（保留原本 status）', () => {
    expect(
      applyTdeeVerdictCode(baseVerdict, { confidence: 'high', tdee_delta_per_day: 201 } as never),
    ).toEqual({
      status: 'on_track',
      code: 'TDEE_HIGHER_THAN_FORMULA',
    })
    expect(
      applyTdeeVerdictCode(baseVerdict, { confidence: 'high', tdee_delta_per_day: -201 } as never),
    ).toEqual({
      status: 'on_track',
      code: 'TDEE_LOWER_THAN_FORMULA',
    })
  })

  it('門檻內時不疊加', () => {
    expect(
      applyTdeeVerdictCode(baseVerdict, { confidence: 'high', tdee_delta_per_day: 200 } as never),
    ).toBe(baseVerdict)
  })
})

describe('buildVerdict', () => {
  it('body_record_count 為 0 時 INSUFFICIENT_BODY_METRIC', () => {
    const meta = { body_record_count: 0, can_compute_energy: false } as never
    expect(buildVerdict(meta, null, 'cut')).toEqual({
      status: 'insufficient_data',
      code: 'INSUFFICIENT_BODY_METRIC',
    })
  })

  it('can_compute_energy 為 false 或 energy.adjusted 為 null 時 INSUFFICIENT_ENERGY', () => {
    const meta = { body_record_count: 1, can_compute_energy: false } as never
    expect(buildVerdict(meta, null, 'cut')).toEqual({
      status: 'insufficient_data',
      code: 'INSUFFICIENT_ENERGY',
    })
  })

  it('資料充足時委派 verdictForGoal 並疊加 TDEE code', () => {
    const meta = { body_record_count: 1, can_compute_energy: true } as never
    const energy = { adjusted: { avg_balance_per_day: -10 } } as never
    expect(buildVerdict(meta, energy, 'cut')).toEqual({
      status: 'on_track',
      code: 'CUT_DEFICIT_OK',
    })
  })
})

function bmRow(overrides: Partial<BodyMetricMirrorRecord> = {}): BodyMetricMirrorRecord {
  return {
    clientUuid: 'bm-1',
    serverId: 1,
    recordDate: '2026-07-01',
    weight: 70,
    height: 175,
    bodyFat: null,
    activityLevel: null,
    bmr: 1600,
    tdee: 2200,
    targetCalories: 2000,
    goalType: 'cut',
    calorieOffset: -200,
    syncStatus: 'synced',
    ...overrides,
  }
}

function dlRow(overrides: Partial<DietLogMirrorRecord> = {}): DietLogMirrorRecord {
  return {
    clientUuid: 'dl-1',
    serverId: 1,
    recordAt: '2026-07-01T04:00:00Z',
    mealType: 'breakfast',
    servingCount: 1,
    foodServerId: 1,
    foodClientUuid: null,
    snapshotFoodName: '雞胸肉',
    snapshotBrand: null,
    snapshotUnit: '份',
    loggedCalories: 1800,
    loggedProtein: 100,
    loggedFat: 50,
    loggedCarbs: 150,
    loggedSodium: 2000,
    syncStatus: 'synced',
    ...overrides,
  }
}

describe('computeEnergyBalanceInsights', () => {
  it('完全沒有體態紀錄時：verdict 為 INSUFFICIENT_BODY_METRIC，weight/energy/goal_progress 皆 null', () => {
    const result = computeEnergyBalanceInsights([], [], null, '2026-07-01', '2026-07-10')

    expect(result.verdict).toEqual({
      status: 'insufficient_data',
      code: 'INSUFFICIENT_BODY_METRIC',
    })
    expect(result.weight).toBeNull()
    expect(result.energy).toBeNull()
    expect(result.goal_progress).toBeNull()
    // daily 涵蓋整個查詢區間（含無資料日，供圖表連續軸），不是空陣列；每一天的欄位皆為 null
    expect(result.daily).toHaveLength(10)
    expect(
      result.daily.every((point) => point.target_kcal === null && point.consumed_kcal === null),
    ).toBe(true)
    expect(result.meta.body_record_count).toBe(0)
  })

  it('排除待同步刪除的體態紀錄', () => {
    const result = computeEnergyBalanceInsights(
      [
        bmRow({ clientUuid: 'a', recordDate: '2026-07-01' }),
        bmRow({ clientUuid: 'deleted', recordDate: '2026-07-02', syncStatus: 'pending_delete' }),
      ],
      [],
      null,
      '2026-07-01',
      '2026-07-05',
    )

    expect(result.meta.body_record_count).toBe(1)
  })

  it('profile 為 null 時 goal_type 預設 maintain', () => {
    const result = computeEnergyBalanceInsights(
      [bmRow({ recordDate: '2026-07-01' })],
      [],
      null,
      '2026-07-01',
      '2026-07-01',
    )

    expect(result.meta.goal_type).toBe('maintain')
  })

  it('完整案例：有體態＋飲食紀錄時算出完整 daily/energy/weight/verdict', () => {
    const bodyMetric = [
      bmRow({
        clientUuid: 'a',
        recordDate: '2026-07-01',
        weight: 72,
        bmr: 1600,
        tdee: 2200,
        targetCalories: 2000,
      }),
      bmRow({
        clientUuid: 'b',
        recordDate: '2026-07-08',
        weight: 70,
        bmr: 1580,
        tdee: 2150,
        targetCalories: 1950,
      }),
    ]
    const dietLog = [
      dlRow({ clientUuid: 'd1', recordAt: '2026-07-01T04:00:00Z', loggedCalories: 1900 }),
      dlRow({ clientUuid: 'd2', recordAt: '2026-07-03T04:00:00Z', loggedCalories: 2000 }),
      dlRow({ clientUuid: 'd3', recordAt: '2026-07-08T04:00:00Z', loggedCalories: 1850 }),
    ]

    const result = computeEnergyBalanceInsights(
      bodyMetric,
      dietLog,
      { goalType: 'cut', targetWeightKg: 65 },
      '2026-07-01',
      '2026-07-10',
    )

    expect(result.meta.body_record_count).toBe(2)
    expect(result.meta.can_compute_energy).toBe(true)
    expect(result.daily).toHaveLength(10) // 7/1~7/10
    expect(result.weight).not.toBeNull()
    expect(result.weight?.measured_change_kg).toBe(-2)
    expect(result.energy?.adjusted).not.toBeNull()
    expect(result.reference).not.toBeNull()
    expect(result.goal_progress).not.toBeNull()
    expect(result.goal_progress?.target_weight_kg).toBe(65)
    expect(result.verdict.status).not.toBe('insufficient_data')
    // 7/2, 7/4~7/7, 7/9, 7/10 沒有紀錄，用平均補值
    expect(result.meta.diet_imputed_days).toBeGreaterThan(0)
    expect(result.meta.diet_recorded_days).toBe(3)
  })

  it('同日兩列（本地 + 已在伺服器）只算一筆，伺服器那筆為準', () => {
    const result = computeEnergyBalanceInsights(
      [
        bmRow({
          clientUuid: 'local',
          serverId: null,
          recordDate: '2026-07-01',
          weight: 75,
          syncStatus: 'conflict',
        }),
        bmRow({ clientUuid: 'srv', serverId: 9, recordDate: '2026-07-01', weight: 70 }),
        bmRow({ clientUuid: 'later', serverId: 10, recordDate: '2026-07-08', weight: 69 }),
      ],
      [],
      { goalType: 'cut', targetWeightKg: 65 },
      '2026-07-01',
      '2026-07-10',
    )

    expect(result.meta.body_record_count).toBe(2)
    expect(result.weight?.measured_change_kg).toBe(-1)
  })

  it('沒有 target_weight_kg 時 goal_progress 為 null', () => {
    const result = computeEnergyBalanceInsights(
      [
        bmRow({ clientUuid: 'a', recordDate: '2026-07-01' }),
        bmRow({ clientUuid: 'b', recordDate: '2026-07-05' }),
      ],
      [],
      { goalType: 'cut', targetWeightKg: null },
      '2026-07-01',
      '2026-07-05',
    )

    expect(result.goal_progress).toBeNull()
  })
})
