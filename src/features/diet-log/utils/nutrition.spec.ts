import { describe, expect, it } from 'vitest'
import { formatCalories, formatServingCount, previewLoggedCalories, roundHalfUp } from './nutrition'

describe('diet-log nutrition', () => {
  it.each([
    [1.234, 2, 1.23],
    [1.235, 2, 1.24],
    [12.25, 1, 12.3],
    [-1.235, 2, -1.24],
  ])('roundHalfUp(%s, %s) = %s', (value, places, expected) => {
    expect(roundHalfUp(value, places)).toBe(expected)
  })

  it('非有限數值原樣回傳', () => {
    expect(roundHalfUp(Number.POSITIVE_INFINITY, 2)).toBe(Number.POSITIVE_INFINITY)
  })

  it('預覽熱量先將份數四捨五入至兩位，再將熱量四捨五入至一位', () => {
    expect(previewLoggedCalories(123.45, 1.235)).toBe(153.1)
  })

  it('S31：購物籃預覽半位乘法邊界採精確十進位結果', () => {
    expect(previewLoggedCalories(1.1, 1.5)).toBe(1.7)
  })

  it('熱量固定一位小數，份數最多兩位且移除尾零', () => {
    expect(formatCalories(12)).toBe('12.0')
    expect(formatCalories(12.25)).toBe('12.3')
    expect(formatServingCount(1)).toBe('1')
    expect(formatServingCount(1.2)).toBe('1.2')
    expect(formatServingCount(1.235)).toBe('1.24')
  })
})
