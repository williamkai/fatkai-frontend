import { describe, expect, it } from 'vitest'
import { getCurrentPeriod } from './budgetPeriod'

/** 對照後端 app/features/finance/utils/budget_period.py::get_current_period。
 * 建構「Taipei 曆日某天中午」的 UTC 瞬時，避免測試機本地時區影響 Taipei 曆日判斷。 */
function taipeiNoon(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 4, 0, 0))
}

describe('getCurrentPeriod (monthly)', () => {
  it('已到達本月計費日：本期從本月計費日開始', () => {
    const result = getCurrentPeriod('monthly', 15, taipeiNoon(2026, 7, 20))
    expect(result.periodStart).toBe('2026-07-15')
    expect(result.periodEnd).toBe('2026-08-14')
  })

  it('尚未到達本月計費日：本期從上月計費日開始', () => {
    const result = getCurrentPeriod('monthly', 15, taipeiNoon(2026, 7, 10))
    expect(result.periodStart).toBe('2026-06-15')
    expect(result.periodEnd).toBe('2026-07-14')
  })

  it('billing_start_day=31：每月獨立 clamp 到當月實際天數，不延續上個月結果', () => {
    // 2026 年 2 月非閏年只有 28 天；今天還沒到 2/28（clamp 後的候選日），本期落在 1/31 ~ 2/27
    const result = getCurrentPeriod('monthly', 31, taipeiNoon(2026, 2, 10))
    expect(result.periodStart).toBe('2026-01-31')
    expect(result.periodEnd).toBe('2026-02-27')
  })

  it('billing_start_day=31：今天剛好等於 clamp 後的候選日，本期從今天開始', () => {
    const result = getCurrentPeriod('monthly', 31, taipeiNoon(2026, 2, 28))
    expect(result.periodStart).toBe('2026-02-28')
    expect(result.periodEnd).toBe('2026-03-30')
  })

  it('半開區間換算 UTC：Taipei 固定 UTC+8', () => {
    const result = getCurrentPeriod('monthly', 15, taipeiNoon(2026, 7, 20))
    expect(result.periodStartUtcIso).toBe('2026-07-14T16:00:00.000Z')
    // periodEnd=2026-08-14，換算成 exclusive 邊界是 2026-08-15 00:00 Taipei
    expect(result.periodEndExclusiveUtcIso).toBe('2026-08-14T16:00:00.000Z')
  })
})

describe('getCurrentPeriod (yearly)', () => {
  it('billing_start_day 代表起算月份；今天月份已到達起算月，本期從今年該月 1 號開始', () => {
    const result = getCurrentPeriod('yearly', 4, taipeiNoon(2026, 6, 15))
    expect(result.periodStart).toBe('2026-04-01')
    expect(result.periodEnd).toBe('2027-03-31')
  })

  it('今天月份尚未到達起算月，本期從去年該月 1 號開始', () => {
    const result = getCurrentPeriod('yearly', 4, taipeiNoon(2026, 2, 15))
    expect(result.periodStart).toBe('2025-04-01')
    expect(result.periodEnd).toBe('2026-03-31')
  })
})
