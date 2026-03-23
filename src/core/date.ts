/**
 * 取得本地日期的 YYYY-MM-DD 字串
 */
export const formatDateLocal = (date: Date = new Date()): string => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 取得本地時間的 HH:MM 字串
 */
export const formatTimeLocal = (date: Date = new Date()): string => {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

/**
 * 取得完整的 ISO 格式字串 (本地時間) -> YYYY-MM-DDTHH:MM:SS
 */
export const formatDateTimeLocal = (date: Date = new Date()): string => {
  const dateStr = formatDateLocal(date)
  const timeStr = formatTimeLocal(date)
  const seconds = String(date.getSeconds()).padStart(2, '0')
  return `${dateStr}T${timeStr}:${seconds}`
}

/**
 * 合併日期與時間字串 -> YYYY-MM-DDTHH:MM:SS
 */
export const combineDateTime = (dateStr: string, timeStr: string): string => {
  const fullTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr
  return `${dateStr}T${fullTime}`
}
