import { describe, expect, it } from 'vitest'
import { computeProgressPercent, roundProgressPercent } from './progressPercent'

describe('財務進度百分比', () => {
  it('以 HALF_UP 顯示半位進度並處理無限額及超額進度', () => {
    expect(roundProgressPercent(42.5)).toBe(43)
    expect(computeProgressPercent(5, 8)).toBe(63)
    expect(computeProgressPercent(1, 0)).toBe(0)
    expect(computeProgressPercent(12, 10)).toBe(100)
    expect(computeProgressPercent(-1, 10)).toBe(0)
  })
})
