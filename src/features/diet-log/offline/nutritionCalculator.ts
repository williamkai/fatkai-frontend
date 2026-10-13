import { roundHalfUp, multiplyRoundHalfUp, multiplyDivideRoundHalfUp } from '@/core/utils/numeric'

/**
 * 離線建立飲食紀錄時的本機營養素試算，比照後端 DietLogService._calculate_nutrients 的公式
 * （logged_X = food.X * 份數，四捨五入）。這裡只是離線時的即時預覽值，伺服器仍是最終權威——
 * push 成功後 markSynced 一律用伺服器回傳值覆蓋，跟 body-metric 離線 BMR/TDEE 試算是同一個定位。
 */
export interface OfflineDietNutrientsInput {
  calories: number
  protein: number
  fat: number
  carbohydrates: number
  sodium: number | null
}

export interface OfflineDietNutrientsResult {
  loggedCalories: number
  loggedProtein: number
  loggedFat: number
  loggedCarbs: number
  loggedSodium: number
}

export function calculateOfflineDietNutrients(
  food: OfflineDietNutrientsInput,
  servingCount: number,
): OfflineDietNutrientsResult {
  const serving = roundHalfUp(servingCount, 2)
  return {
    loggedCalories: multiplyRoundHalfUp(food.calories, serving, 1),
    loggedProtein: multiplyRoundHalfUp(food.protein, serving, 2),
    loggedFat: multiplyRoundHalfUp(food.fat, serving, 2),
    loggedCarbs: multiplyRoundHalfUp(food.carbohydrates, serving, 2),
    loggedSodium: multiplyRoundHalfUp(food.sodium ?? 0, serving, 0),
  }
}

/**
 * 食物列已不存在（例如食物被刪除後 `food_item_id` 變成 null）時，離線改份數無法重新以食物計算；
 * 改依新舊份數比例縮放現有的營養快照，精度與 HALF_UP 規則同 {@link calculateOfflineDietNutrients}。
 * 舊份數不是正數時無法推算比例，回傳 null。
 */
export function scaleOfflineDietNutrients(
  logged: OfflineDietNutrientsResult,
  oldServingCount: number,
  newServingCount: number,
): OfflineDietNutrientsResult | null {
  if (!(oldServingCount > 0)) return null
  const serving = roundHalfUp(newServingCount, 2)
  return {
    loggedCalories: multiplyDivideRoundHalfUp(logged.loggedCalories, serving, oldServingCount, 1),
    loggedProtein: multiplyDivideRoundHalfUp(logged.loggedProtein, serving, oldServingCount, 2),
    loggedFat: multiplyDivideRoundHalfUp(logged.loggedFat, serving, oldServingCount, 2),
    loggedCarbs: multiplyDivideRoundHalfUp(logged.loggedCarbs, serving, oldServingCount, 2),
    loggedSodium: multiplyDivideRoundHalfUp(logged.loggedSodium, serving, oldServingCount, 0),
  }
}
