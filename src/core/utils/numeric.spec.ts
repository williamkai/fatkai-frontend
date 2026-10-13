import { describe, expect, it } from 'vitest'
import { roundHalfUp, multiplyRoundHalfUp, multiplyDivideRoundHalfUp } from './numeric'

describe('roundHalfUp', () => {
  it('正數 .5 進位（對照後端 decimal_round ROUND_HALF_UP）', () => {
    expect(roundHalfUp(2.5, 0)).toBe(3)
    expect(roundHalfUp(1.25, 1)).toBe(1.3)
  })

  it('負數 .5 遠離零進位，跟 JS 原生 Math.round 行為不同', () => {
    // Math.round(-2.5) === -2（向正無窮捨入），但 decimal_round(Decimal("-2.5"), 0) === -3
    expect(roundHalfUp(-2.5, 0)).toBe(-3)
  })

  it('一般無條件進位/捨去情況維持正確', () => {
    expect(roundHalfUp(1.234, 2)).toBe(1.23)
    expect(roundHalfUp(1.236, 2)).toBe(1.24)
  })

  it('十進位乘法產生的正負半數邊界依 HALF_UP 捨入', () => {
    expect(roundHalfUp(2.01 * 0.5, 2)).toBe(1.01)
    expect(roundHalfUp(-2.01 * 0.5, 2)).toBe(-1.01)
  })

  it('依最短十進位表示處理正負小數半數與科學記號', () => {
    expect(roundHalfUp(1.005, 2)).toBe(1.01)
    expect(roundHalfUp(-1.005, 2)).toBe(-1.01)
    expect(roundHalfUp(1.1 * 0.5, 1)).toBe(0.6)
    expect(roundHalfUp(-1.1 * 0.5, 1)).toBe(-0.6)
    expect(roundHalfUp(1.25e-3, 4)).toBe(0.0013)
  })

  it('0 不受符號位影響', () => {
    expect(roundHalfUp(0, 2)).toBe(0)
  })

  it('預設捨入到小數 2 位', () => {
    expect(roundHalfUp(3.14159)).toBe(3.14)
  })
})

describe('精確十進位乘除', () => {
  it.each([
    [1.15, 1.5, 2, 1.73],
    [-1.15, 1.5, 2, -1.73],
    [1.15, -1.5, 2, -1.73],
    [1.25e-3, 2, 3, 0.003],
    [2.01, 0.5, 2, 1.01],
    [0, 10, 2, 0],
    [125, 1, -1, 130],
  ])('multiplyRoundHalfUp(%s, %s, %s) = %s', (value, multiplier, places, expected) => {
    expect(multiplyRoundHalfUp(value, multiplier, places)).toBe(expected)
  })

  it('份數比例不先轉浮點，循環小數於最後一步捨入', () => {
    expect(multiplyDivideRoundHalfUp(1.15, 3, 2, 2)).toBe(1.73)
    expect(multiplyDivideRoundHalfUp(1, 1, 3, 2)).toBe(0.33)
    expect(multiplyDivideRoundHalfUp(1.15, 3, -2, 2)).toBe(-1.73)
    expect(() => multiplyDivideRoundHalfUp(1, 1, 0, 2)).toThrow(RangeError)
    expect(() => multiplyRoundHalfUp(Number.NaN, 1)).toThrow(RangeError)
  })
})
