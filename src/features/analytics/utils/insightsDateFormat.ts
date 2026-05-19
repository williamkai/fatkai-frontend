/** 綜合分析區塊用的短日期格式（卡片、摘要） */

export function shouldShowYearInInsightsDates(dates: string[]): boolean {
  if (dates.length === 0) return false
  if (dates.length > 90) return true
  const years = new Set(dates.map((d) => d.slice(0, 4)))
  return years.size > 1
}

/** ISO 曆日 → 短格式，如 3/10 或 26/3/10 */
export function formatInsightsShortDate(isoDate: string, showYear = false): string {
  const [y = '0000', m = '0', d = '0'] = isoDate.split('-')
  if (showYear) {
    return `${y.slice(2)}/${parseInt(m, 10)}/${parseInt(d, 10)}`
  }
  return `${parseInt(m, 10)}/${parseInt(d, 10)}`
}

export interface InsightsDateRangeLabels {
  startLabel: string
  endLabel: string
}

/** 起迄短標籤（分開顯示，避免窄欄換行） */
export function formatInsightsDateRangeLabels(
  startIso: string,
  endIso: string,
): InsightsDateRangeLabels {
  const showYear = shouldShowYearInInsightsDates([startIso, endIso])
  return {
    startLabel: formatInsightsShortDate(startIso, showYear),
    endLabel: formatInsightsShortDate(endIso, showYear),
  }
}

/** 單行區間（en-dash，比 ~ 省寬） */
export function formatInsightsDateRangeInline(startIso: string, endIso: string): string {
  const { startLabel, endLabel } = formatInsightsDateRangeLabels(startIso, endIso)
  return `${startLabel} – ${endLabel}`
}
