/**
 * 離線建立飲食紀錄時的本機營養素試算，比照後端 DietLogService._calculate_nutrients 的公式
 * （logged_X = food.X * 份數，四捨五入）。這裡只是離線時的即時預覽值，伺服器仍是最終權威——
 * push 成功後 markSynced 一律用伺服器回傳值覆蓋，跟 body-metric 離線 BMR/TDEE 試算是同一個定位。
 */
function round(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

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
  return {
    loggedCalories: round(food.calories * servingCount, 1),
    loggedProtein: round(food.protein * servingCount, 2),
    loggedFat: round(food.fat * servingCount, 2),
    loggedCarbs: round(food.carbohydrates * servingCount, 2),
    loggedSodium: round((food.sodium ?? 0) * servingCount, 0),
  }
}
