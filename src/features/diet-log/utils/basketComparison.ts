import { roundHalfUp } from '@/core/utils/numeric'
import type {
  BasketComparisonKey,
  BasketComparisonRow,
  BasketNutrientTotals,
  NutritionTargetComparison,
} from '../types'

const PLACES = 1

const ROWS: ReadonlyArray<{
  key: BasketComparisonKey
  totalsKey: keyof BasketNutrientTotals
  label: string
  unit: string
}> = [
  { key: 'calories', totalsKey: 'calories', label: '熱量', unit: 'kcal' },
  { key: 'protein', totalsKey: 'protein', label: '蛋白質', unit: 'g' },
  { key: 'fat', totalsKey: 'fat', label: '脂肪', unit: 'g' },
  { key: 'carbs', totalsKey: 'carbohydrates', label: '碳水', unit: 'g' },
]

const clampRatio = (value: number): number => Math.min(1, Math.max(0, value))

/**
 * 「已吃 + 購物籃」對照當日目標。沒有目標資料（無體態資料或 dashboard 尚未載入）回 null，畫面不顯示對照。
 */
export function buildBasketComparison(
  totals: BasketNutrientTotals,
  comparison: NutritionTargetComparison | null | undefined,
): BasketComparisonRow[] | null {
  if (!comparison) return null

  return ROWS.map(({ key, totalsKey, label, unit }) => {
    const { target, consumed } = comparison[key]
    const basket = totals[totalsKey]
    const projected = roundHalfUp(consumed + basket, PLACES)
    const isOver = target > 0 && projected > target
    const consumedRatio = target > 0 ? clampRatio(consumed / target) : 0
    const basketRatio = target > 0 ? clampRatio((consumed + basket) / target) - consumedRatio : 0
    const gap = roundHalfUp(Math.abs(target - projected), PLACES)
    return {
      key,
      label,
      unit,
      target,
      consumed,
      basket,
      projected,
      consumedRatio,
      basketRatio,
      isOver,
      gapText: isOver ? `超出 ${gap}` : `還剩 ${gap}`,
    }
  })
}
