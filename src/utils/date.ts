/**
 * 取得本地日期的 YYYY-MM-DD 字串
 * 避免 ISOString 導致的時區日期偏移問題
 */
export const formatDateLocal = (date: Date = new Date()): string => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
