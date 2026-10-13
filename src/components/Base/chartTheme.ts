/**
 * 圖表共用配色的單一來源（N12）。
 *
 * ApexCharts 在 JS 裡產生 SVG，吃不到 CSS 變數，所以圖表色用 JS 常數維護；其中語意狀態色與
 * `assets/styles/tokens.css` 的 `--status-*` 必須相同（chartTheme.spec.ts 會比對），避免卡片進度條
 * （走 CSS 變數）與圖表（走這裡）出現色差。圖表檔案請從這裡取色，不要再寫死十六進位色碼。
 */

/** 預設資料系列配色（依序套用） */
export const CHART_SERIES_COLORS = ['#10b981', '#6366f1', '#f59e0b', '#ef4444', '#8b5cf6'] as const

/** 分類沒有自訂顏色時的圓餅圖備用色（依序套用，循環使用） */
export const CHART_CATEGORY_FALLBACK_COLORS = [
  '#10b981',
  '#6366f1',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#3b82f6',
  '#f43f5e',
] as const

/** 語意狀態色；與 tokens.css 的 --status-success／primary／warning／danger／muted 相同 */
export const CHART_STATUS_COLORS = {
  success: '#10b981',
  primary: '#6366f1',
  warning: '#f59e0b',
  danger: '#ef4444',
  muted: '#9ca3af',
} as const

/** 各餐（早餐、午餐、晚餐、點心）圓環圖配色 */
export const CHART_MEAL_COLORS = ['#fb923c', '#22c55e', '#6366f1', '#f472b6'] as const

/** 營養素比例（蛋白質、脂肪、碳水）圓環圖配色 */
export const CHART_MACRO_COLORS = [
  CHART_STATUS_COLORS.success,
  CHART_STATUS_COLORS.warning,
  CHART_STATUS_COLORS.primary,
] as const

/** 收入、支出、結餘三條線（財務月趨勢圖） */
export const CHART_FLOW_COLORS = [
  CHART_STATUS_COLORS.success,
  CHART_STATUS_COLORS.danger,
  CHART_STATUS_COLORS.primary,
] as const

export interface ThemedColor {
  light: string
  dark: string
}

/** 亮暗色各一個值的強調色；深色背景上用較亮的色階維持對比 */
export const CHART_ACCENT_COLORS = {
  primary: { light: '#6366f1', dark: '#818cf8' },
  success: { light: '#10b981', dark: '#34d399' },
  warning: { light: '#f59e0b', dark: '#fbbf24' },
  /** 體重趨勢圖的實測點，與 success 刻意拉開色階 */
  measured: { light: '#34d399', dark: '#6ee7b7' },
} as const satisfies Record<string, ThemedColor>

export function themedColor(color: ThemedColor, isDark: boolean): string {
  return isDark ? color.dark : color.light
}

/** 軸刻度文字（與網頁次要文字對齊） */
export const CHART_AXIS_TICK_COLOR = '#9ca3af'

/** 軸標題、圖例、圓餅中心文字等主要文字色（與網頁內文對齊） */
export function chartLabelColor(isDark: boolean): string {
  return isDark ? '#e4e4e7' : '#374151'
}

/** 圖表格線 */
export function chartGridColor(isDark: boolean): string {
  return isDark ? '#3f3f46' : '#f3f4f6'
}

/** 圓環圖「剩餘」的底色（正常／超標兩種） */
export function chartRemainderColor(isDark: boolean, isExcess: boolean): string {
  if (isExcess) return isDark ? '#52525b' : '#e5e7eb'
  return isDark ? '#3f3f46' : '#e0e7ff'
}
