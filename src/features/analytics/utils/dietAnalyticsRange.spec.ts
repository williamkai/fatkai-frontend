import { describe, expect, it } from 'vitest'
import { getMonthsInDateRange, isMonthInRangeList, spansMultipleYears } from './dietAnalyticsRange'

describe('dietAnalyticsRange', () => {
  it('同年度月份使用短標籤並包含首尾月', () => {
    const months = getMonthsInDateRange('2026-02-28', '2026-04-01')

    expect(months).toEqual([
      { year: 2026, month: 2, key: '2026-2', label: '2月' },
      { year: 2026, month: 3, key: '2026-3', label: '3月' },
      { year: 2026, month: 4, key: '2026-4', label: '4月' },
    ])
    expect(spansMultipleYears('2026-02-28', '2026-04-01')).toBe(false)
  })

  it('跨年月份顯示年份並可驗證選取是否仍在範圍', () => {
    const months = getMonthsInDateRange('2025-12-20', '2026-02-01')

    expect(months.map((item) => item.label)).toEqual(['2025/12', '2026/1', '2026/2'])
    expect(spansMultipleYears('2025-12-20', '2026-02-01')).toBe(true)
    expect(isMonthInRangeList(months, 2026, 1)).toBe(true)
    expect(isMonthInRangeList(months, 2026, 3)).toBe(false)
  })
})
