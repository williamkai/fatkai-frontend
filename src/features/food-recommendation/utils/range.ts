import type {
  RangeInputs,
  RangeMode,
  RangeNutrient,
  RangeTolerance,
  FoodRecommendationRequest,
} from '../types'

type NutrientRanges = NonNullable<FoodRecommendationRequest['nutrient_ranges']>

export interface ComputedRange {
  min: number | null
  max: number | null
  /** 剩餘量 ≤ 0 且該營養素有設範圍，畫面顯示「今天已達標」 */
  isDepleted: boolean
}

const EMPTY_RANGE: ComputedRange = { min: null, max: null, isDepleted: false }

/** 依剩餘量、Range Mode 與容許值換算 min／max；剩餘量為空（沒有目標）時兩端留空讓使用者手填 */
export function computeRange(
  remaining: number | null,
  mode: RangeMode,
  tolerance: RangeTolerance,
): ComputedRange {
  if (remaining === null || mode === 'none') return EMPTY_RANGE

  const isDepleted = remaining <= 0
  const base = Math.max(remaining, 0)
  const above = tolerance.unit === 'percent' ? base * tolerance.above : tolerance.above
  if (mode === 'cap') return { min: null, max: Math.round(base + above), isDepleted }

  const below = tolerance.unit === 'percent' ? base * tolerance.below : tolerance.below
  return {
    min: Math.max(Math.round(base - below), 0),
    max: Math.round(base + above),
    isDepleted,
  }
}

/** 單一營養素的前端驗證；通過回傳 null，否則回傳要顯示的說明 */
export function validateRange(min: number | null, max: number | null): string | null {
  if ((min !== null && min < 0) || (max !== null && max < 0)) return '數值不可小於 0'
  if (min !== null && max !== null && min > max) return '下限不可大於上限'
  return null
}

export interface BuiltNutrientRanges {
  ranges: NutrientRanges
  errors: Partial<Record<RangeNutrient, string>>
}

/** 把四個營養素的輸入轉成請求的 `nutrient_ranges`；「不限制」或兩端皆空的營養素整個省略 */
export function buildNutrientRanges(inputs: RangeInputs): BuiltNutrientRanges {
  const ranges: NutrientRanges = {}
  const errors: BuiltNutrientRanges['errors'] = {}

  for (const key of Object.keys(inputs) as RangeNutrient[]) {
    const { mode, min, max } = inputs[key]
    if (mode === 'none') continue

    const error = validateRange(min, max)
    if (error) errors[key] = error
    if (min === null && max === null) continue

    ranges[key] = {
      ...(min !== null && { min }),
      ...(max !== null && { max }),
    }
  }

  return { ranges, errors }
}
