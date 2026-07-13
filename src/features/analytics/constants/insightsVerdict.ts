/** 綜合分析 verdict.code — 與後端 InsightsVerdictCode 同步 */

export const INSIGHTS_VERDICT_CODES = [
  'CUT_DEFICIT_OK',
  'CUT_SURPLUS',
  'CUT_NEAR_MAINTENANCE',
  'BULK_SURPLUS_OK',
  'BULK_DEFICIT',
  'BULK_NEAR_MAINTENANCE',
  'MAINTAIN_BALANCED',
  'MAINTAIN_DRIFT',
  'INSUFFICIENT_BODY_METRIC',
  'INSUFFICIENT_ENERGY',
  'TDEE_HIGHER_THAN_FORMULA',
  'TDEE_LOWER_THAN_FORMULA',
] as const

export type InsightsVerdictCode = (typeof INSIGHTS_VERDICT_CODES)[number]

const VERDICT_CODE_SET = new Set<string>(INSIGHTS_VERDICT_CODES)

export function isInsightsVerdictCode(code: string): code is InsightsVerdictCode {
  return VERDICT_CODE_SET.has(code)
}

/** 主文案（依 code）；severity 請用 API 的 verdict.status */
export const INSIGHTS_VERDICT_MESSAGES: Record<InsightsVerdictCode, string> = {
  CUT_DEFICIT_OK: '減脂期間，平均攝取低於目標熱量，方向正確。',
  CUT_SURPLUS: '減脂期間，平均攝取高於目標熱量（盈餘），與減脂方向不符。',
  CUT_NEAR_MAINTENANCE: '減脂期間，熱量差接近維持，赤字不足但未嚴重超標。',
  BULK_SURPLUS_OK: '增重期間，平均攝取高於目標熱量，方向正確。',
  BULK_DEFICIT: '增重期間，平均攝取低於目標熱量（赤字），與增重方向不符。',
  BULK_NEAR_MAINTENANCE: '增重期間，熱量差接近維持，盈餘不足但未嚴重赤字。',
  MAINTAIN_BALANCED: '維持期間，平均熱量差接近平衡。',
  MAINTAIN_DRIFT: '維持期間，平均熱量差偏離平衡。',
  INSUFFICIENT_BODY_METRIC: '尚無體態紀錄，無法評估飲食與目標的符合度。',
  INSUFFICIENT_ENERGY: '飲食或目標熱量資料不足，無法計算熱量平衡。',
  TDEE_HIGHER_THAN_FORMULA: '依體重變化反推，實際代謝可能高於公式估算（目標熱量可再評估）。',
  TDEE_LOWER_THAN_FORMULA: '依體重變化反推，實際代謝可能低於公式估算（目標熱量可再評估）。',
}

const VERDICT_MESSAGE_FALLBACK = '無法顯示總評說明，請稍後再試。'

export function getInsightsVerdictMessage(code: string): string {
  if (isInsightsVerdictCode(code)) {
    return INSIGHTS_VERDICT_MESSAGES[code]
  }
  return VERDICT_MESSAGE_FALLBACK
}
