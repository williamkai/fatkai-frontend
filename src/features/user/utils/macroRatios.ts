/** 三大營養素比例（碳水／蛋白／脂肪）加總與 100% 驗證 */

export interface MacroRatiosInput {
  carbs_ratio?: number | null
  protein_ratio?: number | null
  fat_ratio?: number | null
}

/** 浮點數加總誤差容許範圍；輸入精度已限制在小數 1 位，此範圍足以吸收浮點誤差但不影響實質驗證 */
const MACRO_RATIO_TOTAL_TOLERANCE = 0.01

/** 三大營養素比例加總（缺值視為 0） */
export function sumMacroRatios(ratios: MacroRatiosInput): number {
  return (ratios.carbs_ratio ?? 0) + (ratios.protein_ratio ?? 0) + (ratios.fat_ratio ?? 0)
}

/** 三大營養素比例總和是否為 100%（容許浮點誤差，避免像 99.99999999999999 這類值被誤判為不合法） */
export function isMacroRatioTotalValid(ratios: MacroRatiosInput): boolean {
  return Math.abs(sumMacroRatios(ratios) - 100) < MACRO_RATIO_TOTAL_TOLERANCE
}
