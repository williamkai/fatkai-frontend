/** 分析頁查詢區間上限（曆日數，含首尾） */
export const MAX_ANALYTICS_CALENDAR_DAYS = 365

/** 分析頁預設區間起日：當年 1 月 1 日（本地曆日 YYYY-MM-DD） */
export function getYearStart(): string {
  return `${new Date().getFullYear()}-01-01`
}

/** 曆日數（含首尾），與後端分析區間參數一致 */
export function getInclusiveCalendarDaySpan(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00`)
  const end = new Date(`${endDate}T00:00:00`)
  const msPerDay = 24 * 60 * 60 * 1000
  return Math.floor((end.getTime() - start.getTime()) / msPerDay) + 1
}
