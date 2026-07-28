/** 分析頁查詢區間上限（曆日數，含首尾） */
export const MAX_ANALYTICS_CALENDAR_DAYS = 365

/** 分析頁預設區間起日：當年 1 月 1 日（本地曆日 YYYY-MM-DD） */
export function getYearStart(): string {
  return `${new Date().getFullYear()}-01-01`
}

/** 曆日數（含首尾），與後端分析區間參數一致 */
export function getInclusiveCalendarDaySpan(startDate: string, endDate: string): number {
  const start = parseYmdToUtcMs(startDate)
  const end = parseYmdToUtcMs(endDate)
  const msPerDay = 24 * 60 * 60 * 1000
  return Math.floor((end - start) / msPerDay) + 1
}

/** 查詢區間是否在允許的曆日上限內（含首尾） */
export function isAnalyticsRangeAllowed(startDate: string, endDate: string): boolean {
  const span = getInclusiveCalendarDaySpan(startDate, endDate)
  return Number.isFinite(span) && span >= 1 && span <= MAX_ANALYTICS_CALENDAR_DAYS
}

function parseYmdToUtcMs(value: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return Number.NaN

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const utcMs = Date.UTC(year, month - 1, day)
  const date = new Date(utcMs)
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return Number.NaN
  }
  return utcMs
}

/**
 * 區間過長時顯示一致 warning，並回傳是否允許繼續查詢。
 * toast 僅由此 helper 發出一次；呼叫端勿再重複 ElMessage。
 */
export function warnIfAnalyticsRangeTooLong(startDate: string, endDate: string): boolean {
  if (isAnalyticsRangeAllowed(startDate, endDate)) {
    return true
  }
  ElMessage.warning(`查詢區間不可超過 ${MAX_ANALYTICS_CALENDAR_DAYS} 個曆日，請縮小日期範圍`)
  return false
}
