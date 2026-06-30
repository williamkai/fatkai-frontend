/** diet-log 專用：份數／熱量預覽與顯示（對齊 fatkai-api app/shared/numeric.py） */

const PLACES_SERVING = 2
const PLACES_CALORIES = 1

/** 四捨五入至指定小數位（ROUND_HALF_UP；熱量／份數為正數時與後端一致） */
export function roundHalfUp(value: number, places: number): number {
  if (!Number.isFinite(value)) {
    return value
  }
  const factor = 10 ** places
  const adjusted = value >= 0 ? value + Number.EPSILON : value - Number.EPSILON
  return Math.round(adjusted * factor) / factor
}

/**
 * 購物籃預覽熱量：先 round 份數 2 位，再 round 熱量 1 位
 * （對齊 DietLogService._calculate_nutrients + round_logged_nutrients）
 */
export function previewLoggedCalories(
  foodCaloriesPerServing: number,
  servingCount: number,
): number {
  const serving = roundHalfUp(servingCount, PLACES_SERVING)
  return roundHalfUp(foodCaloriesPerServing * serving, PLACES_CALORIES)
}

/** 顯示熱量（1 位小數，對齊 logged_calories） */
export function formatCalories(value: number): string {
  return roundHalfUp(value, PLACES_CALORIES).toFixed(PLACES_CALORIES)
}

/** 顯示份數（最多 2 位，去尾零） */
export function formatServingCount(value: number): string {
  const rounded = roundHalfUp(value, PLACES_SERVING)
  return parseFloat(rounded.toFixed(PLACES_SERVING)).toString()
}
