export interface MonthInRange {
  year: number
  month: number
  key: string
  label: string
}

export function spansMultipleYears(startDate: string, endDate: string): boolean {
  const startYear = new Date(`${startDate}T00:00:00`).getFullYear()
  const endYear = new Date(`${endDate}T00:00:00`).getFullYear()
  return startYear !== endYear
}

/** 查詢區間內所有月份（由早到晚），含首尾月 */
export function getMonthsInDateRange(startDate: string, endDate: string): MonthInRange[] {
  const start = new Date(`${startDate}T00:00:00`)
  const end = new Date(`${endDate}T00:00:00`)
  const crossYear = spansMultipleYears(startDate, endDate)

  const months: MonthInRange[] = []
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1)
  const endMonthStart = new Date(end.getFullYear(), end.getMonth(), 1)

  while (cursor <= endMonthStart) {
    const year = cursor.getFullYear()
    const month = cursor.getMonth() + 1
    months.push({
      year,
      month,
      key: `${year}-${month}`,
      label: crossYear ? `${year}/${month}` : `${month}月`,
    })
    cursor.setMonth(cursor.getMonth() + 1)
  }

  return months
}

export function isMonthInRangeList(
  monthsInRange: MonthInRange[],
  year: number,
  month: number,
): boolean {
  return monthsInRange.some((item) => item.year === year && item.month === month)
}
