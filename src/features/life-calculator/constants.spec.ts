import { describe, expect, it } from 'vitest'
import { getDefaultExpectedAge, TAIWAN_LIFE_EXPECTANCY_DEFAULTS } from './constants'

describe('getDefaultExpectedAge', () => {
  it('性別為 M 時回傳男性平均餘命預設值', () => {
    expect(getDefaultExpectedAge('M')).toBe(TAIWAN_LIFE_EXPECTANCY_DEFAULTS.M)
  })

  it('性別為 F 時回傳女性平均餘命預設值', () => {
    expect(getDefaultExpectedAge('F')).toBe(TAIWAN_LIFE_EXPECTANCY_DEFAULTS.F)
  })

  it('性別為 O 時回傳其他性別平均餘命預設值', () => {
    expect(getDefaultExpectedAge('O')).toBe(TAIWAN_LIFE_EXPECTANCY_DEFAULTS.OTHER)
  })

  it('性別為 null 時回退其他性別平均餘命預設值', () => {
    expect(getDefaultExpectedAge(null)).toBe(TAIWAN_LIFE_EXPECTANCY_DEFAULTS.OTHER)
  })

  it('性別為 undefined 時回退其他性別平均餘命預設值', () => {
    expect(getDefaultExpectedAge(undefined)).toBe(TAIWAN_LIFE_EXPECTANCY_DEFAULTS.OTHER)
  })
})
