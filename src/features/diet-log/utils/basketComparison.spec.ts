import { describe, expect, it } from 'vitest'
import type { NutritionTargetComparison } from '../types'
import { buildBasketComparison } from './basketComparison'

const detail = (target: number, consumed: number) => ({
  target,
  consumed,
  remaining: target - consumed,
  is_excess: consumed > target,
})

const comparison: NutritionTargetComparison = {
  calories: detail(2000, 1200),
  protein: detail(100, 90),
  fat: detail(60, 20),
  carbs: detail(0, 0),
}

describe('buildBasketComparison', () => {
  const totals = { calories: 500, protein: 20, fat: 10, carbohydrates: 30 }

  it('沒有目標資料時回 null', () => {
    expect(buildBasketComparison(totals, null)).toBeNull()
    expect(buildBasketComparison(totals, undefined)).toBeNull()
  })

  it('已吃加購物籃對照目標，未超標顯示還剩', () => {
    const [calories] = buildBasketComparison(totals, comparison)!
    expect(calories).toMatchObject({
      key: 'calories',
      projected: 1700,
      isOver: false,
      gapText: '還剩 300',
    })
    expect(calories!.consumedRatio).toBeCloseTo(0.6)
    expect(calories!.basketRatio).toBeCloseTo(0.25)
  })

  it('超標時標記並顯示超出量，進度條截斷在 100%', () => {
    const protein = buildBasketComparison(totals, comparison)![1]!
    expect(protein).toMatchObject({ projected: 110, isOver: true, gapText: '超出 10' })
    expect(protein.consumedRatio + protein.basketRatio).toBe(1)
  })

  it('目標為 0 時不判斷超標、進度為 0', () => {
    const carbs = buildBasketComparison(totals, comparison)![3]!
    expect(carbs).toMatchObject({ isOver: false, consumedRatio: 0, basketRatio: 0 })
  })
})
