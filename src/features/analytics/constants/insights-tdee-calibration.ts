/** TDEE 校正區塊 calibration_note_code — 與後端 _calibration_note_code 同步 */

export const INSIGHTS_TDEE_CALIBRATION_CODES = [
  'TDEE_ALIGNED_WITH_FORMULA',
  'TDEE_HIGHER_THAN_FORMULA',
  'TDEE_LOWER_THAN_FORMULA',
  'TDEE_CALIBRATION_LOW_CONFIDENCE',
  'TDEE_CALIBRATION_UNAVAILABLE',
] as const

export type InsightsTdeeCalibrationCode = (typeof INSIGHTS_TDEE_CALIBRATION_CODES)[number]

const TDEE_CODE_SET = new Set<string>(INSIGHTS_TDEE_CALIBRATION_CODES)

export function isInsightsTdeeCalibrationCode(code: string): code is InsightsTdeeCalibrationCode {
  return TDEE_CODE_SET.has(code)
}

export const INSIGHTS_TDEE_CALIBRATION_MESSAGES: Record<InsightsTdeeCalibrationCode, string> = {
  TDEE_ALIGNED_WITH_FORMULA: '依體重變化反推的代謝與公式估算接近。',
  TDEE_HIGHER_THAN_FORMULA: '實際代謝可能高於公式估算，可評估是否提高目標熱量。',
  TDEE_LOWER_THAN_FORMULA: '實際代謝可能低於公式估算，可評估是否降低目標熱量。',
  TDEE_CALIBRATION_LOW_CONFIDENCE: '飲食紀錄覆蓋不足，TDEE 校正僅供參考。',
  TDEE_CALIBRATION_UNAVAILABLE: '資料不足，無法進行 TDEE 校正。',
}

const TDEE_MESSAGE_FALLBACK = '無法顯示 TDEE 校正說明。'

export function getInsightsTdeeCalibrationMessage(code: string): string {
  if (isInsightsTdeeCalibrationCode(code)) {
    return INSIGHTS_TDEE_CALIBRATION_MESSAGES[code]
  }
  return TDEE_MESSAGE_FALLBACK
}

export const INSIGHTS_TDEE_CONFIDENCE_LABEL: Record<'high' | 'medium' | 'low', string> = {
  high: '高',
  medium: '中',
  low: '低',
}
