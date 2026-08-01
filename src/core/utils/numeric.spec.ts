import { describe, expect, it } from 'vitest'
import { roundHalfUp } from './numeric'

describe('roundHalfUp', () => {
  it('正數 .5 進位（對照後端 decimal_round ROUND_HALF_UP）', () => {
    expect(roundHalfUp(2.5, 0)).toBe(3)
    // 1.25 在 IEEE754 是精確值（5/4），避免用 1.005 這類 .xx5 字面量——它實際儲存成
    // 1.00499999999999989...，不是真正的邊界案例，會誤判成 roundHalfUp 的 bug。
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

  it('0 不受符號位影響', () => {
    expect(roundHalfUp(0, 2)).toBe(0)
  })

  it('預設捨入到小數 2 位', () => {
    expect(roundHalfUp(3.14159)).toBe(3.14)
  })
})
