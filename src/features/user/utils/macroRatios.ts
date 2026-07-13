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

/** 三大營養素比例總和是否恰好為 100% */
export function isMacroRatioTotalValid(ratios: MacroRatiosInput): boolean {
  return sumMacroRatios(ratios) === 100
}
