/** 三大營養素比例（碳水／蛋白／脂肪）加總與 100% 驗證 */

export interface MacroRatiosInput {
  carbs_ratio?: number | null
  protein_ratio?: number | null
  fat_ratio?: number | null
}

/** 三大營養素比例加總（缺值視為 0） */
export function sumMacroRatios(ratios: MacroRatiosInput): number {
  return (ratios.carbs_ratio ?? 0) + (ratios.protein_ratio ?? 0) + (ratios.fat_ratio ?? 0)
}

/**
 * 三大營養素比例是否合法：後端三欄皆為 `int` 且須一起送出、總和為 100，
 * 因此三欄都必須是整數（不可為 null／小數）且總和恰為 100。
 */
export function isMacroRatioTotalValid(ratios: MacroRatiosInput): boolean {
  const values = [ratios.carbs_ratio, ratios.protein_ratio, ratios.fat_ratio]
  if (!values.every((value) => typeof value === 'number' && Number.isInteger(value))) return false
  return sumMacroRatios(ratios) === 100
}
