import { describe, expect, it } from 'vitest'
import { buildDailyRows, computeDietAnalytics } from './dietAnalyticsCompute'
import type { DietLogMirrorRecord } from '@/features/diet-log/offline/types'

function mirrorRow(overrides: Partial<DietLogMirrorRecord> = {}): DietLogMirrorRecord {
  return {
    clientUuid: 'log-1',
    serverId: 1,
    recordAt: '2026-07-25T04:00:00Z',
    mealType: 'breakfast',
    servingCount: 1,
    foodServerId: 3,
    foodClientUuid: null,
    snapshotFoodName: '雞胸肉',
    snapshotBrand: null,
    snapshotUnit: '份',
    loggedCalories: 165,
    loggedProtein: 31,
    loggedFat: 3.6,
    loggedCarbs: 0,
    loggedSodium: 74,
    syncStatus: 'synced',
    ...overrides,
  }
}

describe('computeDietAnalytics', () => {
  it('沒有任何紀錄時：daily/by_month 空陣列，stats 全 null，meta 仍反映查詢區間', () => {
    const result = computeDietAnalytics([], '2026-07-01', '2026-07-31')

    expect(result.daily).toEqual([])
    expect(result.by_month).toEqual([])
    expect(result.stats).toEqual({
      avg_calories_per_logged_day: null,
      avg_protein_per_logged_day: null,
      avg_fat_per_logged_day: null,
      avg_carbohydrates_per_logged_day: null,
      avg_sodium_per_logged_day: null,
    })
    expect(result.meta).toEqual({
      start_date: '2026-07-01',
      end_date: '2026-07-31',
      calendar_day_count: 31,
      logged_day_count: 0,
      log_coverage_ratio: 0,
    })
  })

  it('依台北曆日分組加總，daily 依 target_date 新到舊排序', () => {
    const result = computeDietAnalytics(
      [
        mirrorRow({ clientUuid: 'a', recordAt: '2026-07-01T04:00:00Z', loggedCalories: 100 }),
        mirrorRow({ clientUuid: 'b', recordAt: '2026-07-01T10:00:00Z', loggedCalories: 50 }),
        mirrorRow({ clientUuid: 'c', recordAt: '2026-07-03T04:00:00Z', loggedCalories: 300 }),
      ],
      '2026-07-01',
      '2026-07-31',
    )

    expect(result.daily.map((row) => row.target_date)).toEqual(['2026-07-03', '2026-07-01'])
    expect(result.daily[1]?.total_calories).toBe(150)
  })

  it('各營養素分別取對應小數位（熱量1位／蛋白脂肪碳水2位／鈉0位）', () => {
    const result = computeDietAnalytics(
      [
        mirrorRow({
          loggedCalories: 100.15,
          loggedProtein: 10.126,
          loggedFat: 5.555,
          loggedCarbs: 20.004,
          loggedSodium: 74.6,
        }),
      ],
      '2026-07-25',
      '2026-07-25',
    )

    const row = result.daily[0]
    expect(row?.total_calories).toBe(100.2)
    expect(row?.total_protein).toBe(10.13)
    expect(row?.total_fat).toBe(5.56)
    expect(row?.total_carbohydrates).toBe(20)
    expect(row?.total_sodium).toBe(75)
  })

  it('TPE 曆日邊界：UTC 16:00 算台北隔天，不落在查詢區間外', () => {
    const result = computeDietAnalytics(
      [mirrorRow({ recordAt: '2026-06-30T16:00:00Z' })], // 台北曆日 2026-07-01
      '2026-07-01',
      '2026-07-31',
    )

    expect(result.daily).toHaveLength(1)
    expect(result.daily[0]?.target_date).toBe('2026-07-01')
  })

  it('待同步刪除的紀錄不列入（區間分析與熱量平衡洞察共用的 buildDailyRows）', () => {
    const records = [
      mirrorRow({ clientUuid: 'kept' }),
      mirrorRow({ clientUuid: 'deleted', syncStatus: 'pending_delete' }),
    ]

    expect(buildDailyRows(records)[0]?.total_calories).toBe(165)
    expect(computeDietAnalytics(records, '2026-07-01', '2026-07-31').daily[0]?.total_calories).toBe(
      165,
    )
  })

  it('查詢區間外的紀錄不列入', () => {
    const result = computeDietAnalytics(
      [mirrorRow({ recordAt: '2026-06-30T04:00:00Z' })],
      '2026-07-01',
      '2026-07-31',
    )

    expect(result.daily).toEqual([])
  })

  it('stats 為有紀錄曆日的平均（分母是 logged_day_count，不是 calendar_day_count）', () => {
    const result = computeDietAnalytics(
      [
        mirrorRow({ clientUuid: 'a', recordAt: '2026-07-01T04:00:00Z', loggedCalories: 100 }),
        mirrorRow({ clientUuid: 'b', recordAt: '2026-07-02T04:00:00Z', loggedCalories: 300 }),
      ],
      '2026-07-01',
      '2026-07-10', // 10 個曆日，但只有 2 天有紀錄
    )

    expect(result.stats.avg_calories_per_logged_day).toBe(200) // (100+300)/2，不是 /10
    expect(result.meta.calendar_day_count).toBe(10)
    expect(result.meta.logged_day_count).toBe(2)
    expect(result.meta.log_coverage_ratio).toBe(0.2)
  })

  it('by_month 依 (year, month) 由舊到新排序，跟 daily 的新到舊相反', () => {
    const result = computeDietAnalytics(
      [
        mirrorRow({ clientUuid: 'a', recordAt: '2026-08-01T04:00:00Z' }),
        mirrorRow({ clientUuid: 'b', recordAt: '2026-07-01T04:00:00Z' }),
      ],
      '2026-07-01',
      '2026-08-31',
    )

    expect(result.by_month.map((b) => `${b.year}-${b.month}`)).toEqual(['2026-7', '2026-8'])
  })

  it('by_month 邊界月只算查詢區間內的重疊天數，不是整個月', () => {
    const result = computeDietAnalytics(
      [mirrorRow({ recordAt: '2026-07-20T04:00:00Z' })],
      '2026-07-15', // 7 月只從 15 號開始算
      '2026-07-31',
    )

    const julyBucket = result.by_month.find((b) => b.year === 2026 && b.month === 7)
    expect(julyBucket?.calendar_day_count).toBe(17) // 7/15 ~ 7/31 含首尾
    expect(julyBucket?.logged_day_count).toBe(1)
  })
})
