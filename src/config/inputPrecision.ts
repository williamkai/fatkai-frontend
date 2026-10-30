/**
 * 跨 feature 共用的數值輸入 UI 精度／步進（對齊 fatkai-api numeric.py；不做業務 round）。
 * 食物營養欄位的 max 對齊 fatkai-api nutrition/constants.py（超過會被後端 422）。
 */
export const NUTRITION_INPUT = {
  calories: { precision: 1, step: 0.1, max: 999999999.9 },
  macros: { precision: 2, step: 0.01, max: 99999999.99 },
  sodium: { precision: 0, step: 1, max: 9999999999 },
  /** 食物定義：每份數量／包裝份數（手 key 為主） */
  serving: { precision: 2, step: 0.01, max: 999999.99 },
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
