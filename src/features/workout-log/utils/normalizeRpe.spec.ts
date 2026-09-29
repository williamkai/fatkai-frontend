import { describe, expect, it } from 'vitest'
import { normalizeRpe } from './normalizeRpe'

describe('normalizeRpe', () => {
  it('1–10 原值保留', () => {
    expect(normalizeRpe(1)).toBe(1)
    expect(normalizeRpe(8.5)).toBe(8.5)
    expect(normalizeRpe(10)).toBe(10)
  })

  it('null 維持 null', () => {
    expect(normalizeRpe(null)).toBeNull()
  })

  it('0 或低於 1（舊資料／舊離線草稿）改成 null，避免後端 422', () => {
    expect(normalizeRpe(0)).toBeNull()
    expect(normalizeRpe(0.5)).toBeNull()
    expect(normalizeRpe(-1)).toBeNull()
  })
})
