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

  it('浮點誤差在容許範圍內仍視為合法（回歸：曾經因嚴格 ===100 被誤擋）', () => {
    // 0.1 在 IEEE 754 下無法精確表示，1/3 * 3 也會有精度誤差
    expect(
      isMacroRatioTotalValid({ carbs_ratio: 0.1 + 0.2, protein_ratio: 0, fat_ratio: 99.7 }),
    ).toBe(true)
    const third = 100 / 3
    expect(
      isMacroRatioTotalValid({ carbs_ratio: third, protein_ratio: third, fat_ratio: third }),
    ).toBe(true)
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
