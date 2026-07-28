import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getInclusiveCalendarDaySpan,
  getYearStart,
  isAnalyticsRangeAllowed,
  MAX_ANALYTICS_CALENDAR_DAYS,
  warnIfAnalyticsRangeTooLong,
} from './analyticsDateRange'

const mocks = vi.hoisted(() => ({
  warning: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    warning: mocks.warning,
  },
}))

describe('analyticsDateRange', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useRealTimers()
  })

  it('取得本地當年度第一天', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 25, 12))

    expect(getYearStart()).toBe('2026-01-01')
  })

  it('以曆日而非經過時數計算含首尾天數', () => {
    expect(getInclusiveCalendarDaySpan('2026-03-08', '2026-03-09')).toBe(2)
    expect(getInclusiveCalendarDaySpan('2026-01-01', '2026-12-31')).toBe(365)
  })

  it('365 天允許，366 天拒絕並只顯示一次 warning', () => {
    expect(isAnalyticsRangeAllowed('2026-01-01', '2026-12-31')).toBe(true)
    expect(warnIfAnalyticsRangeTooLong('2026-01-01', '2027-01-01')).toBe(false)
    expect(mocks.warning).toHaveBeenCalledWith(
      `查詢區間不可超過 ${MAX_ANALYTICS_CALENDAR_DAYS} 個曆日，請縮小日期範圍`,
    )
  })

  it('拒絕反向或不存在的曆日，避免把無效區間送往 API', () => {
    expect(isAnalyticsRangeAllowed('2026-07-02', '2026-07-01')).toBe(false)
    expect(isAnalyticsRangeAllowed('2026-02-30', '2026-03-01')).toBe(false)
    expect(isAnalyticsRangeAllowed('not-a-date', '2026-03-01')).toBe(false)
  })
})
