/**
 * 日期／時間工具。專案日期規則（與後端 `app/utils/date_utils.py` 一致）：
 * - 曆日（record_date、「今天」、區間起訖、預算週期）一律是台北（Asia/Taipei）曆日，不看裝置時區。
 * - 時間點（`timestamptz`）以 UTC ISO 傳輸；顯示時換成台北鐘面（`formatUtcIsoToTpe*`）。
 * - 使用者輸入的「日期＋時間」視為台北鐘面，以 `encodeTpeYmdAndTimeToApiIsoUtc` 轉 UTC。
 * - 禁止用裝置時區取得「現在」的曆日或鐘面（`new Date().getDate()`、`toLocale*String()` 等）。
 *   需要「現在」請用 `todayTpeYmd()`、`nowTpeHm()`。
 */
/**
 * 把「以 y/m/d 建構的 Date」（日曆元件值、曆日運算的載體）格式化為 YYYY-MM-DD。
 * 只用於曆日運算；不可傳入 `new Date()` 當作「今天」（請用 `todayTpeYmd()`），所以不提供預設值。
 */
export const formatDateLocal = (date: Date): string => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 將時間點（瞬時）編為 RFC 3339 UTC（`...Z`），供 API body（如 `timestamptz`）使用。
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
 * 將 UTC ISO 瞬時格式化為 Asia/Taipei 曆日 YYYY-MM-DD（跟後端 `timestamptz_to_tpe_calendar_date`
 * 同語意，用於飲食/健身儀表板本地分組與比對，與 `formatUtcIsoToTpeYmd` 的裝置本地時區不同）。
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

/** 日期選擇器 `disabled-date` 用：晚於台北今天的曆日（與後端生日不得為未來一致）。 */
export const isAfterTpeToday = (day: Date): boolean => formatDateLocal(day) > todayTpeYmd()

/** UTC ISO 瞬時以台北鐘面顯示，保留秒數供訓練編輯。 */
export function formatUtcIsoToTpeHms(iso: string): string {
  const date = parseUtcIsoToDate(iso)
  if (!date) return ''
  const shifted = new Date(date.getTime() + 8 * 60 * 60 * 1000)
  return [shifted.getUTCHours(), shifted.getUTCMinutes(), shifted.getUTCSeconds()]
    .map((value: number): string => String(value).padStart(2, '0'))
    .join(':')
}

/** UTC ISO 瞬時以台北鐘面顯示 HH:mm。 */
export function formatUtcIsoToTpeHm(iso: string): string {
  const hms = formatUtcIsoToTpeHms(iso)
  return hms ? hms.slice(0, 5) : ''
}

/** UTC ISO 瞬時換成台北曆日 YYYY-MM-DD（顯示用，語意同 `toTpeCalendarDateYmd`）。 */
export const formatUtcIsoToTpeYmd = (iso: string): string => toTpeCalendarDateYmd(iso)

/** UTC ISO 瞬時以台北時間顯示 `YYYY-MM-DD HH:mm`；無效值回傳空字串。 */
export function formatUtcIsoToTpeDateTime(iso: string): string {
  const ymd = formatUtcIsoToTpeYmd(iso)
  return ymd ? `${ymd} ${formatUtcIsoToTpeHm(iso)}` : ''
}

/** 目前台北鐘面 HH:mm，與 `todayTpeYmd()` 搭配作為「現在」的預設日期時間。 */
export const nowTpeHm = (): string => formatUtcIsoToTpeHm(new Date().toISOString())

/**
 * 把台北鐘面的現在（或指定瞬時）轉成「以本地欄位表示同一鐘面」的 Date，
 * 供只能用 Date 運算的曆日計算使用（例如生日距今天數）；此 Date 的 getTime() 不是真實瞬時。
 */
export function tpeWallClockAsLocalDate(ms: number = Date.now()): Date {
  const shifted = new Date(ms + 8 * 60 * 60 * 1000)
  return new Date(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate(),
    shifted.getUTCHours(),
    shifted.getUTCMinutes(),
    shifted.getUTCSeconds(),
  )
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

/**
 * 台北曆日 YYYY-MM-DD 的顯示標籤：今天／昨天，其餘為「M月D日 (週X)」。
 * 「今天」以 Asia/Taipei 判斷，不受裝置時區影響（與後端、日誌頁其餘邏輯一致）。
 */
export const formatTpeYmdLabel = (ymd: string): string => {
  const today = todayTpeYmd()
  if (ymd === today) return '今天'
  if (ymd === addDaysToYmd(today, -1)) return '昨天'
  const [year, month, day] = ymd.split('-').map(Number)
  const weekDay = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'][
    new Date(year ?? 0, (month ?? 1) - 1, day ?? 1).getDay()
  ]
  return `${month}月${day}日 (${weekDay})`
}
