import { describe, expect, it } from 'vitest'

import type { BodyMetricMirrorRecord } from '@/features/body-metric/offline/types'
import type { BodyGoalType } from '@/features/body-metric/types'
import golden from '../test/weightTrendGolden.json'
import type { WeightTrendResponse } from '../types'
import {
  buildEwmaTrend,
  buildWeightSeries,
  classifyRate,
  computeWeightTrend,
  estimateGoalEta,
  flagDeviation,
  isPlateau,
  regressionLossRateKgPerWeek,
  weeklyStats,
  windowAverage,
  type WeightSeries,
} from './weightTrendCompute'

const D0 = '2026-09-01' // 週二

function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function series(values: number[], start = D0): WeightSeries {
  return new Map(values.map((v, i) => [addDays(start, i), v]))
}

function mirror(
  recordDate: string,
  weight: number,
  patch: Partial<BodyMetricMirrorRecord> = {},
): BodyMetricMirrorRecord {
  return {
    clientUuid: `${recordDate}-${weight}-${patch.syncStatus ?? 'synced'}`,
    serverId: 1,
    recordDate,
    weight,
    height: null,
    bodyFat: null,
    activityLevel: null,
    bmr: null,
    tdee: null,
    targetCalories: null,
    goalType: null,
    calorieOffset: null,
    syncStatus: 'synced',
    ...patch,
  }
}

describe('與後端黃金資料一致（fatkai-api GetWeightTrendUseCase 實際輸出）', () => {
  it.each(golden)('$name', (c) => {
    const records = c.records.map(([date, weight]) => mirror(date as string, Number(weight)))
    const profile = {
      targetWeightKg: c.target === null ? null : Number(c.target),
      goalType: c.goal_type as BodyGoalType,
    }
    const actual = computeWeightTrend(records, profile, c.start, c.end)
    // JSON 往返：-0 與 0 在 JSON 等價，與 API 回應一致
    expect(JSON.parse(JSON.stringify(actual)) as WeightTrendResponse).toEqual(c.expected)
  })
})

describe('windowAverage', () => {
  it('筆數足夠回傳平均', () => {
    expect(windowAverage(series([70, 71, 72, 73]), addDays(D0, 3))).toEqual({ avg: 71.5, count: 4 })
  })
  it('不足 4 筆回傳 null', () => {
    expect(windowAverage(series([70, 71, 72]), addDays(D0, 2))).toEqual({ avg: null, count: 3 })
  })
  it('視窗外的舊紀錄不納入', () => {
    const weights = new Map([[D0, 90], ...series([70, 70, 70, 70], addDays(D0, 10))])
    expect(windowAverage(weights, addDays(D0, 13))).toEqual({ avg: 70, count: 4 })
  })
})

describe('buildEwmaTrend', () => {
  it('缺紀錄日沿用前一日趨勢', () => {
    const trend = buildEwmaTrend(
      new Map([
        [D0, 70],
        [addDays(D0, 2), 71],
      ]),
      D0,
      addDays(D0, 3),
    )
    expect(trend.get(D0)).toBe(70)
    expect(trend.get(addDays(D0, 1))).toBe(70)
    expect(trend.get(addDays(D0, 2))).toBeCloseTo(70.1, 10)
    expect(trend.get(addDays(D0, 3))).toBeCloseTo(70.1, 10)
  })
  it('首筆紀錄前無值', () => {
    const trend = buildEwmaTrend(new Map([[addDays(D0, 2), 70]]), D0, addDays(D0, 3))
    expect(trend.has(D0)).toBe(false)
    expect(trend.get(addDays(D0, 2))).toBe(70)
  })
})

describe('flagDeviation', () => {
  it('超過 1.0 標水分波動，剛好 1.0 不標', () => {
    expect(flagDeviation(1.01)).toBe('likely_water_fluctuation')
    expect(flagDeviation(-1.5)).toBe('likely_water_fluctuation')
    expect(flagDeviation(1.0)).toBeNull()
    expect(flagDeviation(null)).toBeNull()
  })
})

describe('regressionLossRateKgPerWeek', () => {
  const linear = (n: number): number[] => Array.from({ length: n }, (_, i) => 80 - 0.1 * i)
  it('線性減重為正', () => {
    const rate = regressionLossRateKgPerWeek(series(linear(14)), addDays(D0, 13), 14)
    expect(rate).toBeCloseTo(0.7, 8)
  })
  it('點數不足為 null', () => {
    expect(regressionLossRateKgPerWeek(series([80, 79.9, 79.8]), addDays(D0, 2), 14)).toBeNull()
  })
  it('增重為負', () => {
    const rate = regressionLossRateKgPerWeek(
      series([70, 70.2, 70.4, 70.6, 70.8]),
      addDays(D0, 4),
      14,
    )
    expect(rate).not.toBeNull()
    expect(rate as number).toBeLessThan(0)
  })
})

describe('classifyRate 邊界', () => {
  it.each([
    [-0.1, 'gaining'],
    [0, 'very_slow'],
    [0.24, 'very_slow'],
    [0.25, 'slow'],
    [0.49, 'slow'],
    [0.5, 'moderate'],
    [1.0, 'moderate'],
    [1.01, 'fast'],
  ] as const)('%s → %s', (pct, expected) => {
    expect(classifyRate(pct)).toBe(expected)
  })
})

describe('isPlateau', () => {
  it('不足 21 天為 false', () => {
    expect(isPlateau(series(Array(15).fill(70)), addDays(D0, 14))).toBe(false)
  })
  it('持平三週為 true', () => {
    expect(isPlateau(series(Array(28).fill(70)), addDays(D0, 27))).toBe(true)
  })
  it('持續減重為 false', () => {
    const losing = Array.from({ length: 28 }, (_, i) => 80 - 0.1 * i)
    expect(isPlateau(series(losing), addDays(D0, 27))).toBe(false)
  })
})

describe('weeklyStats', () => {
  const mon = '2026-09-07'
  it('與上週平均比較', () => {
    const weights = new Map([
      ...series([72, 72, 72, 72], addDays(mon, -7)),
      ...series([71, 71, 71, 71], mon),
    ])
    const stats = weeklyStats(weights, mon, addDays(mon, 6))
    expect(stats.map((s) => s.week_start)).toEqual([mon])
    expect(stats[0]).toMatchObject({
      avg: 71,
      min: 71,
      max: 71,
      count: 4,
      change_kg: -1,
      change_pct: -1.39,
    })
    expect(stats[0]?.low_confidence).toBe(false)
  })
  it('上週無紀錄 change 為 null，且低可信', () => {
    const stats = weeklyStats(series([71, 71, 71], mon), mon, addDays(mon, 6))
    expect(stats[0]?.change_kg).toBeNull()
    expect(stats[0]?.low_confidence).toBe(true)
  })
  it('起日落在週中仍納入該週整週', () => {
    const stats = weeklyStats(series(Array(7).fill(71), mon), addDays(mon, 3), addDays(mon, 6))
    expect(stats.map((s) => s.week_start)).toEqual([mon])
  })
})

describe('estimateGoalEta', () => {
  const today = '2026-10-01'
  it('減重回傳日期範圍', () => {
    const eta = estimateGoalEta(70, 65, 0.5, today)
    expect(eta.reason).toBeNull()
    expect(eta.etaEarliest).toBe(addDays(today, Math.round((5 / 0.6) * 7)))
    expect(eta.etaLatest).toBe(addDays(today, Math.round((5 / 0.4) * 7)))
  })
  it('方向不符／速度為 0', () => {
    expect(estimateGoalEta(70, 65, -0.2, today).reason).toBe('wrong_direction')
    expect(estimateGoalEta(70, 65, 0, today).reason).toBe('wrong_direction')
  })
  it('無速度與已達標', () => {
    expect(estimateGoalEta(70, 65, null, today).reason).toBe('insufficient_data')
    expect(estimateGoalEta(65, 65, 0.3, today).reason).toBe('goal_reached')
  })

  it('依目標類型越過目標視為達成；沒有方向（null／maintain）時維持 wrong_direction', () => {
    expect(estimateGoalEta(64.2, 65, 0.3, today, 'cut').reason).toBe('goal_reached')
    expect(estimateGoalEta(64.2, 65, null, today, 'cut').reason).toBe('goal_reached')
    expect(estimateGoalEta(66, 65, -0.3, today, 'bulk').reason).toBe('goal_reached')
    expect(estimateGoalEta(64.2, 65, 0.3, today, null).reason).toBe('wrong_direction')
    expect(estimateGoalEta(64.2, 65, 0.3, today, 'maintain').reason).toBe('wrong_direction')
    expect(estimateGoalEta(70, 65, 0.5, today, 'cut').reason).toBeNull()
  })
  it('斜率趨近 0 使預估日期溢位時視為資料不足，不輸出 NaN 日期（對照後端 33c3bfc）', () => {
    for (const rate of [1e-6, 1e-9, 3e-11]) {
      const eta = estimateGoalEta(70, 65, rate, today)
      expect(eta.reason).toBe('insufficient_data')
      expect(eta.etaEarliest).toBeNull()
      expect(eta.etaLatest).toBeNull()
      expect(eta.remainingKg).toBe(5)
    }
  })
  it('斜率剛好 0 或浮點雜訊等級（乘積 clean 後為 0）仍是 wrong_direction，不加絕對值門檻', () => {
    expect(estimateGoalEta(70, 65, 0, today).reason).toBe('wrong_direction')
    expect(estimateGoalEta(70, 65, 1e-17, today).reason).toBe('wrong_direction')
  })
  it('預估日期仍在後端 date 上限（9999 年）內時照常輸出', () => {
    const eta = estimateGoalEta(70, 65, 1e-4, today)
    expect(eta.reason).toBeNull()
    expect(eta.etaLatest).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
  it('增重目標且正在增重', () => {
    const eta = estimateGoalEta(70, 73, -0.3, today)
    expect(eta.reason).toBeNull()
    expect(eta.remainingKg).toBe(-3)
    expect((eta.etaEarliest as string) < (eta.etaLatest as string)).toBe(true)
  })
})

describe('buildWeightSeries（本機鏡像取捨）', () => {
  it('排除待同步刪除', () => {
    const s = buildWeightSeries([mirror(D0, 70, { syncStatus: 'pending_delete' })], D0, D0)
    expect(s.size).toBe(0)
  })
  it('同日多列：優先已在伺服器的列（對齊線上）', () => {
    const records = [
      mirror(D0, 99, { serverId: null, syncStatus: 'conflict', localRevision: 5 }),
      mirror(D0, 70, { serverId: 1, syncStatus: 'synced' }),
    ]
    expect(buildWeightSeries(records, D0, D0).get(D0)).toBe(70)
  })
  it('同日皆未上傳：取本機版本較新者', () => {
    const records = [
      mirror(D0, 70, { serverId: null, syncStatus: 'pending_create', localRevision: 1 }),
      mirror(D0, 71, { serverId: null, syncStatus: 'pending_create', localRevision: 3 }),
    ]
    expect(buildWeightSeries(records, D0, D0).get(D0)).toBe(71)
  })
  it('只取 [fetchStart, end]', () => {
    const s = buildWeightSeries(
      [mirror('2026-08-01', 70), mirror('2026-09-20', 70)],
      D0,
      '2026-09-10',
    )
    expect(s.size).toBe(0)
  })
})
