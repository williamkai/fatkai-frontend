import { describe, expect, it } from 'vitest'
import { formatAmount, summarizeRanges } from './format'

describe('formatAmount', () => {
  it.each([
    [300, '300'],
    [7.5, '7.5'],
    [1.25, '1.3'],
    [0.1 + 0.2, '0.3'],
    [0, '0'],
  ])('%s → %s', (value, expected) => {
    expect(formatAmount(value)).toBe(expected)
  })
})

describe('summarizeRanges', () => {
  const nutrients = [
    { key: 'calories', label: '熱量' },
    { key: 'protein', label: '蛋白質' },
    { key: 'fat', label: '脂肪' },
  ]

  it('依模式與數值組成摘要，不限制與空值略過', () => {
    expect(
      summarizeRanges(
        {
          calories: { mode: 'target', min: 300, max: 400 },
          protein: { mode: 'cap', min: null, max: 30 },
          fat: { mode: 'none', min: null, max: null },
        },
        nutrients,
      ),
    ).toBe('熱量 300–400 · 蛋白質 ≤ 30')
  })

  it('全部沒有數值時回空字串', () => {
    expect(summarizeRanges({ calories: { mode: 'target', min: null, max: null } }, nutrients)).toBe(
      '',
    )
  })
})
