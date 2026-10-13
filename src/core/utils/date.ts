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
 * 將本地瞬時編為 RFC 3339 UTC（`...Z`），供 API body（如 `timestamptz`）使用。
 */
export const encodeDateToApiIsoUtc = (date: Date): string => {
  return date.toISOString()
}

/**
 * 解析 API 常見的 UTC ISO 字串（含 `Z` 或偏移）為 Date；無效或空字串則 null。
 */
export const parseUtcIsoToDate = (iso: string): Date | null => {
  const trimmed = iso.trim()
  if (!trimmed) return null
  const d = new Date(trimmed)
  return Number.isNaN(d.getTime()) ? null : d
}

/**
 * 將 UTC ISO 瞬時格式化為使用者本地的 YYYY-MM-DD（列表／行事曆分組用）。
 */
export const formatUtcIsoToLocalYmd = (iso: string): string => {
  const d = parseUtcIsoToDate(iso)
  return d ? formatDateLocal(d) : ''
}

/**
 * 將 UTC ISO 瞬時格式化為使用者本地的 HH:mm。
 */
export const formatUtcIsoToLocalHm = (iso: string): string => {
  const d = parseUtcIsoToDate(iso)
  return d ? formatTimeLocal(d) : ''
}

/**
 * 將 UTC ISO 瞬時格式化為 Asia/Taipei 曆日 YYYY-MM-DD（跟後端 `timestamptz_to_tpe_calendar_date`
 * 同語意，用於飲食/健身儀表板本地分組與比對，與 `formatUtcIsoToLocalYmd` 的裝置本地時區不同）。
 * Taipei 固定 UTC+8、無 DST，位移 8 小時後讀 UTC 曆面即可，不需要時區函式庫。
 */
export const toTpeCalendarDateYmd = (iso: string): string => {
  const d = parseUtcIsoToDate(iso)
  if (!d) return ''
  const tpeMs = d.getTime() + 8 * 60 * 60 * 1000
  const tpe = new Date(tpeMs)
  const year = tpe.getUTCFullYear()
  const month = String(tpe.getUTCMonth() + 1).padStart(2, '0')
  const day = String(tpe.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** 目前的 Asia/Taipei 曆日 YYYY-MM-DD；「今天」的判斷與後端一致，不受裝置時區影響。 */
export const todayTpeYmd = (): string => toTpeCalendarDateYmd(new Date().toISOString())

/** UTC ISO 瞬時以台北鐘面顯示，保留秒數供訓練編輯。 */
export function formatUtcIsoToTpeHms(iso: string): string {
  const date = parseUtcIsoToDate(iso)
  if (!date) return ''
  const shifted = new Date(date.getTime() + 8 * 60 * 60 * 1000)
  return [shifted.getUTCHours(), shifted.getUTCMinutes(), shifted.getUTCSeconds()]
    .map((value: number): string => String(value).padStart(2, '0'))
    .join(':')
}

/** 台北曆日與鐘面轉成 UTC ISO；拒絕不存在的日期和時間。 */
export function encodeTpeYmdAndTimeToApiIsoUtc(dateYmd: string, timeHmOrHms: string): string {
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(timeHmOrHms.trim())
  const dateMs = parseYmdToUtcMs(dateYmd)
  if (!match || !Number.isFinite(dateMs)) throw new Error('無效的台北日期或時間格式')
  const hours = Number(match[1])
  const minutes = Number(match[2])
  const seconds = Number(match[3] ?? 0)
  if (hours > 23 || minutes > 59 || seconds > 59) throw new Error('無效的台北時間範圍')
  return new Date(dateMs + ((hours - 8) * 3600 + minutes * 60 + seconds) * 1000).toISOString()
}

/**
 * 以本地曆日 `YYYY-MM-DD` 與鐘面 `HH:mm` 或 `HH:mm:ss` 組成本地瞬時，再輸出為 UTC ISO 字串。
 * 使用曆元建構子，避免無時區字串在各引擎 `Date.parse` 行為不一致。
 */
export const encodeLocalYmdAndTimeToApiIsoUtc = (dateYmd: string, timeHmOrHms: string): string => {
  const [yStr, moStr, dStr] = dateYmd.split('-')
  const y = Number.parseInt(yStr ?? '', 10)
  const mo = Number.parseInt(moStr ?? '', 10)
  const d = Number.parseInt(dStr ?? '', 10)
  const trimmed = timeHmOrHms.trim()
  const fullTime = trimmed.length === 5 ? `${trimmed}:00` : trimmed
  const parts = fullTime.split(':')
  const hStr = parts[0]
  const mStr = parts[1]
  const sStr = parts[2] ?? '0'
  const h = Number.parseInt(hStr ?? '', 10)
  const mi = Number.parseInt(mStr ?? '', 10)
  const s = Number.parseInt(String(sStr).slice(0, 2), 10)
  if (
    Number.isNaN(y) ||
    Number.isNaN(mo) ||
    Number.isNaN(d) ||
    Number.isNaN(h) ||
    Number.isNaN(mi) ||
    Number.isNaN(s)
  ) {
    throw new Error('無效的本地日期或時間格式')
  }
  if (mo < 1 || mo > 12) throw new Error(`無效的月份：${mo}`)
  if (d < 1 || d > 31) throw new Error(`無效的日期：${d}`)
  if (h < 0 || h > 23) throw new Error(`無效的小時：${h}`)
  if (mi < 0 || mi > 59) throw new Error(`無效的分鐘：${mi}`)
  if (s < 0 || s > 59) throw new Error(`無效的秒數：${s}`)
  const local = new Date(y, mo - 1, d, h, mi, s)
  if (
    Number.isNaN(local.getTime()) ||
    local.getFullYear() !== y ||
    local.getMonth() !== mo - 1 ||
    local.getDate() !== d ||
    local.getHours() !== h ||
    local.getMinutes() !== mi ||
    local.getSeconds() !== s
  ) {
    throw new Error('無效的本地日期時間組合')
  }
  return local.toISOString()
}

/**
 * 將 HH:mm（或帶秒時取前五分鐘）轉為當日 0 點起的分鐘數，供同日比較。
 */
export const timeHHmmToMinutes = (timeStr: string): number => {
  const head = timeStr.trim().length >= 5 ? timeStr.trim().slice(0, 5) : timeStr.trim()
  const [hStr, mStr] = head.split(':')
  const h = Number.parseInt(hStr ?? '', 10)
  const m = Number.parseInt(mStr ?? '', 10)
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return Number.NaN
  }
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
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) {
    return dateStr
  }
  dt.setDate(dt.getDate() + days)
  return formatDateLocal(dt)
}

/** YYYY-MM-DD 起迄區間 */
export type YmdDateRange = { start: string; end: string }

/**
 * 變更起日或迄日後，若兩端皆非空且 start > end（字串 lexicographic），將另一端夾齊。
 */
export function clampYmdRangeOnChange(
  range: YmdDateRange,
  changed: 'start' | 'end',
  value: string,
): YmdDateRange {
  let start = range.start
  let end = range.end
  if (changed === 'start') start = value
  if (changed === 'end') end = value

  if (start && end && start > end) {
    if (changed === 'start') end = start
    else start = end
  }

  return { start, end }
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
 * 兩個 YYYY-MM-DD 曆日之間的天數（含首尾），以曆日而非經過時數計算。
 * 無效日期回傳 NaN。飲食分析（區間/依月彙總）與健身分析的區間上限檢查共用。
 */
export function getInclusiveCalendarDaySpan(startDate: string, endDate: string): number {
  const start = parseYmdToUtcMs(startDate)
  const end = parseYmdToUtcMs(endDate)
  const msPerDay = 24 * 60 * 60 * 1000
  return Math.floor((end - start) / msPerDay) + 1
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
