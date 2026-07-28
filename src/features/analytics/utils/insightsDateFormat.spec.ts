import { describe, expect, it } from 'vitest'
import {
  formatInsightsDateRangeInline,
  formatInsightsDateRangeLabels,
  formatInsightsShortDate,
  shouldShowYearInInsightsDates,
} from './insightsDateFormat'

describe('insightsDateFormat', () => {
  it('短區間同年省略年份，跨年或超過 90 筆則顯示年份', () => {
    expect(shouldShowYearInInsightsDates([])).toBe(false)
    expect(shouldShowYearInInsightsDates(['2026-01-01', '2026-02-01'])).toBe(false)
    expect(shouldShowYearInInsightsDates(['2025-12-31', '2026-01-01'])).toBe(true)
    expect(
      shouldShowYearInInsightsDates(
        Array.from({ length: 91 }, (_, index) => `2026-01-${String(index + 1).padStart(2, '0')}`),
      ),
    ).toBe(true)
  })

  it('輸出卡片與單行日期區間格式', () => {
    expect(formatInsightsShortDate('2026-03-09')).toBe('3/9')
    expect(formatInsightsShortDate('2026-03-09', true)).toBe('26/3/9')
    expect(formatInsightsDateRangeLabels('2025-12-31', '2026-01-01')).toEqual({
      startLabel: '25/12/31',
      endLabel: '26/1/1',
    })
    expect(formatInsightsDateRangeInline('2026-03-09', '2026-03-10')).toBe('3/9 – 3/10')
  })
})
