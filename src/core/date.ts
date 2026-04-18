/**
 * 日期／時間字串工具（本地時區），供紀錄表單、顯示格式等使用。
 */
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

/**
 * 將 HH:mm（或帶秒時取前五分鐘）轉為當日 0 點起的分鐘數，供同日比較。
 */
export const timeHHmmToMinutes = (timeStr: string): number => {
  const head = timeStr.trim().length >= 5 ? timeStr.trim().slice(0, 5) : timeStr.trim()
  const [hStr, mStr] = head.split(':')
  const h = Number.parseInt(hStr ?? '', 10)
  const m = Number.parseInt(mStr ?? '', 10)
  if (Number.isNaN(h) || Number.isNaN(m)) return Number.NaN
  return h * 60 + m
}

/**
 * YYYY-MM-DD 字串依本地曆加減天數（處理月底／跨年）。
 */
export const addDaysToYmd = (dateStr: string, days: number): string => {
  const [y, mo, d] = dateStr.split('-').map((x) => Number.parseInt(x, 10)) as [
    number,
    number,
    number,
  ]
  if (Number.isNaN(y) || Number.isNaN(mo) || Number.isNaN(d)) return dateStr
  const dt = new Date(y, mo - 1, d)
  dt.setDate(dt.getDate() + days)
  return formatDateLocal(dt)
}

/**
 * 補登單一「訓練日」時：若結束鐘面早於開始鐘面，結束應落在隔天。
 */
export const resolveManualEndDateYmd = (
  sessionDateYmd: string,
  startTimeHHmm: string,
  endTimeHHmm: string,
): string => {
  const startMin = timeHHmmToMinutes(startTimeHHmm)
  const endMin = timeHHmmToMinutes(endTimeHHmm)
  if (Number.isNaN(startMin) || Number.isNaN(endMin)) return sessionDateYmd
  if (endMin < startMin) return addDaysToYmd(sessionDateYmd, 1)
  return sessionDateYmd
}
