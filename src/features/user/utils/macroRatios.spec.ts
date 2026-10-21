import { describe, expect, it } from 'vitest'
import { isMacroRatioTotalValid, sumMacroRatios } from './macroRatios'

describe('sumMacroRatios', () => {
  it('缺值視為 0 並正確加總', () => {
    expect(sumMacroRatios({ carbs_ratio: 40, protein_ratio: 30, fat_ratio: 30 })).toBe(100)
    expect(sumMacroRatios({ carbs_ratio: 40 })).toBe(40)
    expect(sumMacroRatios({})).toBe(0)
    expect(sumMacroRatios({ carbs_ratio: null, protein_ratio: null, fat_ratio: null })).toBe(0)
  })
})

describe('isMacroRatioTotalValid', () => {
  it('恰好 100% 視為合法', () => {
    expect(isMacroRatioTotalValid({ carbs_ratio: 40, protein_ratio: 30, fat_ratio: 30 })).toBe(true)
  })

  it('後端為 int：任一欄為小數或 null 皆不合法，即使總和為 100', () => {
    expect(
      isMacroRatioTotalValid({ carbs_ratio: 33.3, protein_ratio: 33.3, fat_ratio: 33.4 }),
    ).toBe(false)
    expect(isMacroRatioTotalValid({ carbs_ratio: null, protein_ratio: 50, fat_ratio: 50 })).toBe(
      false,
    )
    expect(isMacroRatioTotalValid({ carbs_ratio: 50, protein_ratio: 50 })).toBe(false)
  })

  it('明顯超出容許範圍時仍視為不合法', () => {
    expect(isMacroRatioTotalValid({ carbs_ratio: 40, protein_ratio: 30, fat_ratio: 29 })).toBe(
      false,
    )
    expect(isMacroRatioTotalValid({ carbs_ratio: 50, protein_ratio: 30, fat_ratio: 30 })).toBe(
      false,
    )
    expect(isMacroRatioTotalValid({})).toBe(false)
  })
})
