/** 約會日期固定採台北曆日；台北全年為 UTC+08:00。 */
export function encodeTpeDayBoundary(dateYmd: string, boundary: 'start' | 'end'): string {
  const time = boundary === 'start' ? '00:00:00' : '23:59:59'
  return `${dateYmd}T${time}+08:00`
}

/** PATCH 的欄位先與既有值合併，再檢查後端要求的瞬時先後順序。 */
export function isAvailableRangeValid(startAt: string, endAt: string): boolean {
  const startMs = Date.parse(startAt)
  const endMs = Date.parse(endAt)
  return Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs
}
