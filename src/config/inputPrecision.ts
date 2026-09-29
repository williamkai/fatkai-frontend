/**
 * 跨 feature 共用的數值輸入 UI 精度／步進（對齊 fatkai-api numeric.py；不做業務 round）。
 */
export const NUTRITION_INPUT = {
  calories: { precision: 1, step: 0.1 },
  macros: { precision: 2, step: 0.01 },
  sodium: { precision: 0, step: 1 },
  /** 食物定義：每份數量／包裝份數（手 key 為主） */
  serving: { precision: 2, step: 0.01 },
  /** 飲食紀錄：攝取份數（上下鈕 ±0.5；仍可手 key 至 2 位） */
  servingCount: { precision: 2, step: 0.5 },
} as const

export const BODY_METRIC_INPUT = {
  measure: { precision: 2, step: 0.01 },
} as const

export const WORKOUT_INPUT = {
  weight: { precision: 2, step: 0.01 },
  rpe: { precision: 1, step: 0.1, min: 1, max: 10 },
} as const
