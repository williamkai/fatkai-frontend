/** Insights 熱量趨勢圖語意色票（攝取 indigo、計畫 emerald、維持 amber、建議 rose） */

export type InsightsEnergyChartColorRole =
  | 'consumed'
  | 'planTarget'
  | 'maintenance'
  | 'bmr'
  | 'calibrated'

const INSIGHTS_ENERGY_CHART_COLORS: Record<
  InsightsEnergyChartColorRole,
  { light: string; dark: string }
> = {
  /** 攝取：主視覺實線，略深 indigo 與計畫虛線區分 */
  consumed: { light: '#4338ca', dark: '#818cf8' },
  /** 計畫目標：emerald，與攝取 indigo 區分 */
  planTarget: { light: '#059669', dark: '#34d399' },
  /** 維持 TDEE：對齊摘要「維持」欄 amber */
  maintenance: { light: '#d97706', dark: '#fbbf24' },
  /** BMR 下限：中性參考 */
  bmr: { light: '#64748b', dark: '#94a3b8' },
  /** 建議目標（TDEE 校正） */
  calibrated: { light: '#e11d48', dark: '#fb7185' },
}

export function getInsightsEnergyChartColor(
  role: InsightsEnergyChartColorRole,
  isDark: boolean,
): string {
  const pair = INSIGHTS_ENERGY_CHART_COLORS[role]
  return isDark ? pair.dark : pair.light
}
