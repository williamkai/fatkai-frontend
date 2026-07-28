import { describe, expect, it } from 'vitest'
import { getInsightsEnergyChartColor } from './insightsEnergyChartColors'
import {
  getInsightsTdeeCalibrationMessage,
  INSIGHTS_TDEE_CONFIDENCE_LABEL,
  isInsightsTdeeCalibrationCode,
} from './insightsTdeeCalibration'
import { getInsightsVerdictMessage, isInsightsVerdictCode } from './insightsVerdict'
import {
  INSIGHTS_VERDICT_STATUS_LABEL,
  INSIGHTS_VERDICT_STATUS_THEME,
} from './insightsVerdictStatus'

describe('Analytics insights constants', () => {
  it('依亮暗主題取得所有熱量圖語意色', () => {
    expect(getInsightsEnergyChartColor('consumed', false)).toBe('#4338ca')
    expect(getInsightsEnergyChartColor('planTarget', true)).toBe('#34d399')
    expect(getInsightsEnergyChartColor('maintenance', false)).toBe('#d97706')
    expect(getInsightsEnergyChartColor('bmr', true)).toBe('#94a3b8')
    expect(getInsightsEnergyChartColor('calibrated', false)).toBe('#e11d48')
  })

  it('verdict code 有型別守衛、中文訊息與未知值 fallback', () => {
    expect(isInsightsVerdictCode('CUT_DEFICIT_OK')).toBe(true)
    expect(isInsightsVerdictCode('UNKNOWN')).toBe(false)
    expect(getInsightsVerdictMessage('CUT_DEFICIT_OK')).toContain('方向正確')
    expect(getInsightsVerdictMessage('UNKNOWN')).toBe('無法顯示總評說明，請稍後再試。')
  })

  it('TDEE calibration code 有型別守衛、信心標籤與 fallback', () => {
    expect(isInsightsTdeeCalibrationCode('TDEE_ALIGNED_WITH_FORMULA')).toBe(true)
    expect(isInsightsTdeeCalibrationCode('UNKNOWN')).toBe(false)
    expect(getInsightsTdeeCalibrationMessage('TDEE_LOWER_THAN_FORMULA')).toContain('低於')
    expect(getInsightsTdeeCalibrationMessage('UNKNOWN')).toBe('無法顯示 TDEE 校正說明。')
    expect(INSIGHTS_TDEE_CONFIDENCE_LABEL).toEqual({
      high: '高',
      medium: '中',
      low: '低',
    })
  })

  it('每種 verdict status 都有標籤與完整主題色', () => {
    expect(INSIGHTS_VERDICT_STATUS_LABEL).toEqual({
      on_track: '符合目標',
      mixed: '待觀察',
      off_track: '偏離目標',
      insufficient_data: '資料不足',
    })
    expect(Object.values(INSIGHTS_VERDICT_STATUS_THEME)).toSatisfy(
      (themes: Array<{ border: string; bg: string; text: string }>) =>
        themes.every((theme) => theme.border && theme.bg && theme.text),
    )
  })
})
