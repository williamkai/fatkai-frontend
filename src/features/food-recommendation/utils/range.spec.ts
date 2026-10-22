import { describe, expect, it } from 'vitest'
import { RANGE_DEFAULTS } from '../constants'
import type { RangeInputs, RangeMode, RangeTolerance } from '../types'
import { buildNutrientRanges, computeRange, validateRange } from './range'

const percent20: RangeTolerance = { unit: 'percent', below: 0.2, above: 0.2 }
const protein: RangeTolerance = { unit: 'absolute', below: 5, above: 20 }

describe('computeRange', () => {
  const cases: Array<{
    name: string
    remaining: number | null
    mode: RangeMode
    tolerance: RangeTolerance
    expected: { min: number | null; max: number | null; isDepleted: boolean }
  }> = [
    {
      name: '達標＋百分比：剩餘 500 kcal → 400～600',
      remaining: 500,
      mode: 'target',
      tolerance: percent20,
      expected: { min: 400, max: 600, isDepleted: false },
    },
    {
      name: '達標＋絕對量：剩餘 40g → 35～60',
      remaining: 40,
      mode: 'target',
      tolerance: protein,
      expected: { min: 35, max: 60, isDepleted: false },
    },
    {
      name: '達標：剩餘量小於下容許值時 min 夾在 0',
      remaining: 3,
      mode: 'target',
      tolerance: protein,
      expected: { min: 0, max: 23, isDepleted: false },
    },
    {
      name: '不超過：只有 max',
      remaining: 30,
      mode: 'cap',
      tolerance: { unit: 'absolute', below: 0, above: 0 },
      expected: { min: null, max: 30, isDepleted: false },
    },
    {
      name: '不超過＋上限容許值（我的預設）：剩餘 30g、+5g → max 35',
      remaining: 30,
      mode: 'cap',
      tolerance: { unit: 'absolute', below: 0, above: 5 },
      expected: { min: null, max: 35, isDepleted: false },
    },
    {
      name: '不限制：兩端皆省略',
      remaining: 30,
      mode: 'none',
      tolerance: protein,
      expected: { min: null, max: null, isDepleted: false },
    },
    {
      name: '達標：剩餘量為 0 → min 夾 0，標記今天已達標',
      remaining: 0,
      mode: 'target',
      tolerance: protein,
      expected: { min: 0, max: 20, isDepleted: true },
    },
    {
      name: '達標：剩餘量為負 → min 夾 0，max 以 0 為基準',
      remaining: -150,
      mode: 'target',
      tolerance: percent20,
      expected: { min: 0, max: 0, isDepleted: true },
    },
    {
      name: '不超過：剩餘量為負 → max 夾 0',
      remaining: -10,
      mode: 'cap',
      tolerance: { unit: 'absolute', below: 0, above: 0 },
      expected: { min: null, max: 0, isDepleted: true },
    },
    {
      name: '不限制：剩餘量為負不標記已達標',
      remaining: -10,
      mode: 'none',
      tolerance: protein,
      expected: { min: null, max: null, isDepleted: false },
    },
    {
      name: '剩餘量為空：兩端留空讓使用者手填',
      remaining: null,
      mode: 'target',
      tolerance: protein,
      expected: { min: null, max: null, isDepleted: false },
    },
    {
      name: '結果四捨五入到整數',
      remaining: 333,
      mode: 'target',
      tolerance: percent20,
      expected: { min: 266, max: 400, isDepleted: false },
    },
  ]

  it.each(cases)('$name', ({ remaining, mode, tolerance, expected }) => {
    expect(computeRange(remaining, mode, tolerance)).toEqual(expected)
  })
})

describe('validateRange', () => {
  it.each([
    { name: '兩端皆空', min: null, max: null, expected: null },
    { name: '只有下限', min: 10, max: null, expected: null },
    { name: '只有上限', min: null, max: 10, expected: null },
    { name: '下限等於上限', min: 10, max: 10, expected: null },
    { name: '下限小於上限', min: 5, max: 10, expected: null },
    { name: '下限大於上限', min: 11, max: 10, expected: '下限不可大於上限' },
    { name: '下限為負數', min: -1, max: 10, expected: '數值不可小於 0' },
    { name: '上限為負數', min: null, max: -1, expected: '數值不可小於 0' },
  ])('$name', ({ min, max, expected }) => {
    expect(validateRange(min, max)).toBe(expected)
  })
})

describe('buildNutrientRanges', () => {
  const baseInputs = (): RangeInputs => ({
    calories: { mode: 'target', min: 400, max: 600 },
    protein: { mode: 'target', min: null, max: 30 },
    fat: { mode: 'none', min: null, max: null },
    carbohydrates: { mode: 'cap', min: null, max: null },
  })

  it('只輸出有界限的營養素，兩端皆空者省略整個欄位', () => {
    const { ranges, errors } = buildNutrientRanges(baseInputs())

    expect(errors).toEqual({})
    expect(ranges).toEqual({
      calories: { min: 400, max: 600 },
      protein: { max: 30 },
    })
  })

  it('「不限制」時即使欄位有值也兩端皆省略', () => {
    const inputs = baseInputs()
    inputs.calories = { mode: 'none', min: 400, max: 600 }

    expect(buildNutrientRanges(inputs).ranges.calories).toBeUndefined()
  })

  it('下限大於上限時回報該營養素的錯誤', () => {
    const inputs = baseInputs()
    inputs.protein = { mode: 'target', min: 50, max: 30 }

    const { errors } = buildNutrientRanges(inputs)

    expect(errors).toEqual({ protein: '下限不可大於上限' })
  })
})

describe('RANGE_DEFAULTS', () => {
  it('熱量達標 ±20%、蛋白質達標 −5g／+20g、脂肪與碳水不超過', () => {
    expect(RANGE_DEFAULTS.calories).toEqual({ mode: 'target', tolerance: percent20 })
    expect(RANGE_DEFAULTS.protein).toEqual({ mode: 'target', tolerance: protein })
    expect(RANGE_DEFAULTS.fat.mode).toBe('cap')
    expect(RANGE_DEFAULTS.carbohydrates.mode).toBe('cap')
  })
})
