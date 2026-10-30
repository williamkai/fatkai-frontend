import { roundHalfUp, multiplyRoundHalfUp } from '@/core/utils/numeric'
import {
  RANGE_NUTRIENTS,
  SELECTION_QUANTITY_MAX,
  SELECTION_QUANTITY_MIN,
  SELECTION_QUANTITY_STEP,
} from '../constants'
import type {
  NutrientAmounts,
  NutrientStatus,
  NutrientSummary,
  RangeNutrient,
  RecommendationFoodCard,
  SelectionItem,
  SelectionSummary,
} from '../types'
import type { BuiltNutrientRanges } from './range'

/** 營養素數值最多保留 2 位小數，對齊後端 Decimal 的位數 */
const PLACES = 2

/** 數量取最近的 0.5 並夾在 0.5～5；非有限值回最小值 */
export function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) return SELECTION_QUANTITY_MIN
  const stepped = Math.round(value / SELECTION_QUANTITY_STEP) * SELECTION_QUANTITY_STEP
  return Math.min(SELECTION_QUANTITY_MAX, Math.max(SELECTION_QUANTITY_MIN, stepped))
}

export function toggleInSelection(
  items: readonly SelectionItem[],
  card: RecommendationFoodCard,
): SelectionItem[] {
  if (items.some((entry) => entry.card.food_id === card.food_id)) {
    return removeFromSelection(items, card.food_id)
  }
  return [...items, { card, quantity: clampQuantity(card.quantity) }]
}

export function removeFromSelection(
  items: readonly SelectionItem[],
  foodId: number,
): SelectionItem[] {
  return items.filter((entry) => entry.card.food_id !== foodId)
}

/** Bundle 整組加入，數量採後端建議的購買包數；已在 Selection 的食物保留原數量 */
export function addBundleToSelection(
  items: readonly SelectionItem[],
  cards: readonly RecommendationFoodCard[],
): SelectionItem[] {
  const next = [...items]
  for (const card of cards) {
    if (!next.some((entry) => entry.card.food_id === card.food_id)) {
      next.push({ card, quantity: clampQuantity(card.quantity) })
    }
  }
  return next
}

export function setSelectionQuantity(
  items: readonly SelectionItem[],
  foodId: number,
  quantity: number,
): SelectionItem[] {
  return items.map((entry) =>
    entry.card.food_id === foodId ? { ...entry, quantity: clampQuantity(quantity) } : entry,
  )
}

/**
 * 確認記錄時的攝取份數：Selection 的 quantity 是「包數」，Diet Log 的 serving_count 是「份數」，
 * 一包有 total_servings 份；小計用整包營養素 × 包數，記錄量必須同樣換算才會與畫面合計一致。
 */
export function toServingCount(card: RecommendationFoodCard, quantity: number): number {
  return multiplyRoundHalfUp(quantity, card.total_servings, PLACES)
}

function scale(amounts: NutrientAmounts, quantity: number): NutrientAmounts {
  return {
    calories: multiplyRoundHalfUp(amounts.calories, quantity, PLACES),
    protein: multiplyRoundHalfUp(amounts.protein, quantity, PLACES),
    fat: multiplyRoundHalfUp(amounts.fat, quantity, PLACES),
    carbohydrates: multiplyRoundHalfUp(amounts.carbohydrates, quantity, PLACES),
  }
}

function judge(
  total: number,
  range: { min?: number | string | null; max?: number | string | null } | null | undefined,
  unit: string,
): Pick<NutrientSummary, 'status' | 'gapText'> {
  // 後端 Decimal 的 OpenAPI 型別允許字串，統一轉成 number 比較
  const min = range?.min == null ? null : Number(range.min)
  const max = range?.max == null ? null : Number(range.max)
  if (min === null && max === null) return { status: 'unset', gapText: null }

  let status: NutrientStatus = 'within'
  if (min !== null && total < min) status = 'below'
  else if (max !== null && total > max) status = 'above'

  if (status === 'below') {
    return { status, gapText: `還差 ${roundHalfUp((min ?? 0) - total, PLACES)}${unit}` }
  }
  if (status === 'above') {
    return { status, gapText: `超出 ${roundHalfUp(total - (max ?? 0), PLACES)}${unit}` }
  }
  return { status, gapText: '在範圍內' }
}

/** 逐項小計、四個營養素總量與相對 Nutrient Range 的狀態；加總以十進位工具處理，避免浮點誤差 */
export function summarizeSelection(
  items: readonly SelectionItem[],
  ranges: BuiltNutrientRanges['ranges'],
): SelectionSummary {
  const rows = items.map(({ card, quantity }) => ({
    foodId: card.food_id,
    quantity,
    subtotal: scale(card.package_nutrition, quantity),
  }))

  const totals: NutrientAmounts = { calories: 0, protein: 0, fat: 0, carbohydrates: 0 }
  for (const { key } of RANGE_NUTRIENTS) {
    // 各列小計至多 2 位小數，浮點加總後再 HALF_UP 到 2 位即為精確值
    totals[key] = roundHalfUp(
      rows.reduce((sum, row) => sum + row.subtotal[key], 0),
      PLACES,
    )
  }

  const nutrients = {} as Record<RangeNutrient, NutrientSummary>
  for (const { key, unit } of RANGE_NUTRIENTS) {
    nutrients[key] = { total: totals[key], ...judge(totals[key], ranges[key], unit) }
  }
  return { rows, totals, nutrients }
}
