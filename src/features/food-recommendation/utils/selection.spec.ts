import { describe, expect, it } from 'vitest'
import { makeCard } from '../test/fixtures'
import type { NutrientStatus, SelectionItem } from '../types'
import type { BuiltNutrientRanges } from './range'
import {
  addBundleToSelection,
  clampQuantity,
  removeFromSelection,
  setSelectionQuantity,
  summarizeSelection,
  toggleInSelection,
  toServingCount,
} from './selection'

type Ranges = BuiltNutrientRanges['ranges']

const nutrition = (calories: number, protein: number, fat: number, carbohydrates: number) => ({
  calories,
  protein,
  fat,
  carbohydrates,
})

function item(foodId: number, quantity: number, package_nutrition = nutrition(300, 15, 8, 40)) {
  return { card: makeCard(foodId, { package_nutrition }), quantity }
}

describe('summarizeSelection 加總與小計', () => {
  const cases: Array<{
    name: string
    items: SelectionItem[]
    totals: ReturnType<typeof nutrition>
    subtotals: Array<ReturnType<typeof nutrition>>
  }> = [
    { name: '空 Selection 為 0', items: [], totals: nutrition(0, 0, 0, 0), subtotals: [] },
    {
      name: '數量 1',
      items: [item(1, 1)],
      totals: nutrition(300, 15, 8, 40),
      subtotals: [nutrition(300, 15, 8, 40)],
    },
    {
      name: '數量 0.5',
      items: [item(1, 0.5)],
      totals: nutrition(150, 7.5, 4, 20),
      subtotals: [nutrition(150, 7.5, 4, 20)],
    },
    {
      name: '數量 2.5 與整數 2 多項加總',
      items: [item(1, 2.5), item(2, 2, nutrition(120.5, 3.25, 1.5, 22))],
      totals: nutrition(991, 44, 23, 144),
      subtotals: [nutrition(750, 37.5, 20, 100), nutrition(241, 6.5, 3, 44)],
    },
    {
      name: '浮點誤差：0.1＋0.2 不得變成 0.30000000000000004',
      items: [item(1, 1, nutrition(0.1, 0.1, 0.1, 0.1)), item(2, 1, nutrition(0.2, 0.2, 0.2, 0.2))],
      totals: nutrition(0.3, 0.3, 0.3, 0.3),
      subtotals: [nutrition(0.1, 0.1, 0.1, 0.1), nutrition(0.2, 0.2, 0.2, 0.2)],
    },
    {
      name: '浮點誤差：1.1 × 3 與 4.35 × 0.5',
      items: [item(1, 3, nutrition(1.1, 1.1, 1.1, 1.1)), item(2, 0.5, nutrition(4.35, 0, 0, 0))],
      totals: nutrition(5.48, 3.3, 3.3, 3.3),
      subtotals: [nutrition(3.3, 3.3, 3.3, 3.3), nutrition(2.18, 0, 0, 0)],
    },
  ]

  it.each(cases)('$name', ({ items, totals, subtotals }) => {
    const summary = summarizeSelection(items, {})
    expect(summary.totals).toEqual(totals)
    expect(summary.rows.map((row) => row.subtotal)).toEqual(subtotals)
  })

  it('每列帶 foodId 與數量', () => {
    const summary = summarizeSelection([item(7, 1.5)], {})
    expect(summary.rows[0]).toMatchObject({ foodId: 7, quantity: 1.5 })
  })
})

describe('summarizeSelection 狀態與差距文字', () => {
  const calories = (total: number): SelectionItem[] => [item(1, 1, nutrition(total, 0, 0, 0))]
  const cases: Array<{
    name: string
    total: number
    ranges: Ranges
    status: NutrientStatus
    gapText: string | null
  }> = [
    { name: '未設範圍', total: 500, ranges: {}, status: 'unset', gapText: null },
    {
      name: '低於下限',
      total: 392,
      ranges: { calories: { min: 400, max: 700 } },
      status: 'below',
      gapText: '還差 8g',
    },
    {
      name: '剛好等於下限',
      total: 400,
      ranges: { calories: { min: 400, max: 700 } },
      status: 'within',
      gapText: '在範圍內',
    },
    {
      name: '範圍中間',
      total: 550,
      ranges: { calories: { min: 400, max: 700 } },
      status: 'within',
      gapText: '在範圍內',
    },
    {
      name: '剛好等於上限',
      total: 700,
      ranges: { calories: { min: 400, max: 700 } },
      status: 'within',
      gapText: '在範圍內',
    },
    {
      name: '超過上限',
      total: 708,
      ranges: { calories: { min: 400, max: 700 } },
      status: 'above',
      gapText: '超出 8g',
    },
    {
      name: '只有上限、未超過',
      total: 100,
      ranges: { calories: { max: 700 } },
      status: 'within',
      gapText: '在範圍內',
    },
    {
      name: '只有上限、超過',
      total: 700.5,
      ranges: { calories: { max: 700 } },
      status: 'above',
      gapText: '超出 0.5g',
    },
    {
      name: '只有下限、不足',
      total: 0,
      ranges: { calories: { min: 400 } },
      status: 'below',
      gapText: '還差 400g',
    },
    {
      name: '差距無浮點誤差',
      total: 0.3,
      ranges: { calories: { min: 0.6 } },
      status: 'below',
      gapText: '還差 0.3g',
    },
  ]

  it.each(cases)('$name', ({ total, ranges, status, gapText }) => {
    const summary = summarizeSelection(calories(total), ranges)
    expect(summary.nutrients.calories.status).toBe(status)
    expect(summary.nutrients.calories.gapText).toBe(
      gapText === null ? null : gapText.replace('g', 'kcal'),
    )
  })

  it('四個營養素各自判斷、總量永遠存在', () => {
    const summary = summarizeSelection([item(1, 1)], {
      protein: { min: 20 },
      fat: { max: 5 },
    })
    expect(summary.nutrients.calories).toEqual({ total: 300, status: 'unset', gapText: null })
    expect(summary.nutrients.protein.status).toBe('below')
    expect(summary.nutrients.fat.status).toBe('above')
    expect(summary.nutrients.carbohydrates.total).toBe(40)
  })
})

describe('clampQuantity', () => {
  it.each([
    [0, 0.5],
    [0.2, 0.5],
    [0.5, 0.5],
    [0.74, 0.5],
    [0.75, 1],
    [2.5, 2.5],
    [5, 5],
    [7, 5],
    [Number.NaN, 0.5],
  ])('%s → %s', (input, expected) => {
    expect(clampQuantity(input)).toBe(expected)
  })
})

describe('toServingCount', () => {
  it('份數＝包數 × 每包份數，與小計使用的整包營養素一致', () => {
    expect(toServingCount(makeCard(1, { total_servings: 2 }), 1)).toBe(2)
    expect(toServingCount(makeCard(1, { total_servings: 2.5 }), 1.5)).toBe(3.75)
  })

  it('每包 1 份時與包數相同，結果進位到 2 位小數', () => {
    expect(toServingCount(makeCard(1, { total_servings: 1 }), 2)).toBe(2)
    expect(toServingCount(makeCard(1, { total_servings: 1.33 }), 0.5)).toBe(0.67)
  })
})

describe('Selection 操作', () => {
  const a = makeCard(1)
  const b = makeCard(2)

  it('toggle：不在則加入（1 包），在則移除', () => {
    const added = toggleInSelection([], a)
    expect(added).toEqual([{ card: a, quantity: 1 }])
    expect(toggleInSelection(added, a)).toEqual([])
  })

  it('removeFromSelection 只移除指定食物', () => {
    const items = [
      { card: a, quantity: 1 },
      { card: b, quantity: 2 },
    ]
    expect(removeFromSelection(items, 1)).toEqual([{ card: b, quantity: 2 }])
  })

  it('addBundleToSelection：數量採後端建議的購買包數', () => {
    const doubled = makeCard(3, { quantity: 2 })
    expect(addBundleToSelection([], [doubled])).toEqual([{ card: doubled, quantity: 2 }])
  })

  it('addBundleToSelection：整組加入，已存在者保留原數量', () => {
    const items = [{ card: a, quantity: 2.5 }]
    expect(addBundleToSelection(items, [a, b])).toEqual([
      { card: a, quantity: 2.5 },
      { card: b, quantity: 1 },
    ])
  })

  it('setSelectionQuantity 夾在 0.5～5，不影響其他列', () => {
    const items = [
      { card: a, quantity: 1 },
      { card: b, quantity: 1 },
    ]
    expect(setSelectionQuantity(items, 1, 9)[0]?.quantity).toBe(5)
    expect(setSelectionQuantity(items, 1, 0)[0]?.quantity).toBe(0.5)
    expect(setSelectionQuantity(items, 1, 3)[1]?.quantity).toBe(1)
  })
})
