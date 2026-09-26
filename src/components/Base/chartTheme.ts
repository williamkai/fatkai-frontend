/**
 * BaseChart／BaseDonutChart 共用的圖表配色。
 */

/** 預設資料系列配色（依序套用） */
export const CHART_SERIES_COLORS = ['#10b981', '#6366f1', '#f59e0b', '#ef4444', '#8b5cf6'] as const

/** 軸標題、圖例、圓餅中心文字等主要文字色（與網頁內文對齊） */
export function chartLabelColor(isDark: boolean): string {
  return isDark ? '#e4e4e7' : '#374151'
}
