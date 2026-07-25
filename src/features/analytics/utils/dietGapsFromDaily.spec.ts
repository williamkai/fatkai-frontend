import { describe, expect, it } from 'vitest'
import { createInsightsDaily } from '../test/fixtures'
import { buildDietGapRanges, isNonRecordedDietDay } from './dietGapsFromDaily'

describe('dietGapsFromDaily', () => {
  it('將 null 與 imputed 合併成連續缺口，遇 recorded 時切段', () => {
    const gaps = buildDietGapRanges([
      createInsightsDaily({ target_date: '2026-07-01', consumed_source: null }),
      createInsightsDaily({ target_date: '2026-07-02', consumed_source: 'imputed' }),
      createInsightsDaily({ target_date: '2026-07-03', consumed_source: 'recorded' }),
      createInsightsDaily({ target_date: '2026-07-04', consumed_source: null }),
    ])

    expect(gaps).toEqual([
      { start: '2026-07-01', end: '2026-07-02', days: 2 },
      { start: '2026-07-04', end: '2026-07-04', days: 1 },
    ])
  })

  it('空資料沒有缺口，只有 recorded 才不是非實際紀錄日', () => {
    expect(buildDietGapRanges([])).toEqual([])
    expect(isNonRecordedDietDay(null)).toBe(true)
    expect(isNonRecordedDietDay('imputed')).toBe(true)
    expect(isNonRecordedDietDay('recorded')).toBe(false)
  })
})
