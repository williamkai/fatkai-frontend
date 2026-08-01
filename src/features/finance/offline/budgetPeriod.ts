/**
 * 對照後端 `app/features/finance/utils/budget_period.py::get_current_period`，逐行 port。
 * 固定用 Asia/Taipei 曆日計算（跟後端、跟整個 App 的日期慣例一致）；Taipei 固定 UTC+8、無 DST，
 * 不需要時區函式庫，直接位移 8 小時再讀 UTC 欄位即可正確取得 Taipei 曆日。
 */
import type { BudgetPeriodType } from '../types'

interface CalendarDate {
  year: number
  month: number // 1-12
  day: number
}

export interface BudgetPeriod {
  /** YYYY-MM-DD，Taipei 曆日，供畫面顯示 */
  periodStart: string
  periodEnd: string
  /** 半開區間 [start, end) 的 UTC 瞬時，供比對 transactionAt（UTC ISO）用 */
  periodStartUtcIso: string
  periodEndExclusiveUtcIso: string
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function toCalendarKey(d: CalendarDate): number {
  return d.year * 10000 + d.month * 100 + d.day
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

function safeDate(year: number, month: number, day: number): CalendarDate {
  return { year, month, day: Math.min(day, daysInMonth(year, month)) }
}

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const total = month - 1 + delta
  const newYear = year + Math.floor(total / 12)
  const newMonth = (((total % 12) + 12) % 12) + 1
  return { year: newYear, month: newMonth }
}

function addDaysToCalendarDate(d: CalendarDate, deltaDays: number): CalendarDate {
  const dt = new Date(d.year, d.month - 1, d.day)
  dt.setDate(dt.getDate() + deltaDays)
  return { year: dt.getFullYear(), month: dt.getMonth() + 1, day: dt.getDate() }
}

function formatYmd(d: CalendarDate): string {
  return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`
}

/** Taipei 固定 UTC+8：位移 8 小時後讀 UTC 欄位，不受裝置本地時區影響 */
function taipeiToday(now: Date): CalendarDate {
  const taipeiMs = now.getTime() + 8 * 60 * 60 * 1000
  const d = new Date(taipeiMs)
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }
}

function taipeiMidnightToUtcIso(d: CalendarDate): string {
  return new Date(Date.UTC(d.year, d.month - 1, d.day, -8, 0, 0)).toISOString()
}

/** billing_start_day 每月獨立 clamp 到當月實際天數，不延續上個月結果 */
function monthlyPeriod(
  billingStartDay: number,
  today: CalendarDate,
): { periodStart: CalendarDate; periodEnd: CalendarDate } {
  const day = clamp(billingStartDay, 1, 31)
  const candidate = safeDate(today.year, today.month, day)

  let periodStart = candidate
  if (toCalendarKey(candidate) > toCalendarKey(today)) {
    const prev = shiftMonth(today.year, today.month, -1)
    periodStart = safeDate(prev.year, prev.month, day)
  }

  const next = shiftMonth(periodStart.year, periodStart.month, 1)
  const nextStart = safeDate(next.year, next.month, day)
  const periodEnd = addDaysToCalendarDate(nextStart, -1)
  return { periodStart, periodEnd }
}

/** billing_start_day 在 yearly 語意下是起算月份（1-12），永遠從該月 1 號開始，不做日期 clamp */
function yearlyPeriod(
  billingStartMonth: number,
  today: CalendarDate,
): { periodStart: CalendarDate; periodEnd: CalendarDate } {
  const month = clamp(billingStartMonth, 1, 12)
  const periodStart: CalendarDate =
    today.month >= month
      ? { year: today.year, month, day: 1 }
      : { year: today.year - 1, month, day: 1 }
  const periodEnd = addDaysToCalendarDate({ year: periodStart.year + 1, month, day: 1 }, -1)
  return { periodStart, periodEnd }
}

export function getCurrentPeriod(
  periodType: BudgetPeriodType,
  billingStartDay: number,
  now: Date = new Date(),
): BudgetPeriod {
  const today = taipeiToday(now)
  const { periodStart, periodEnd } =
    periodType === 'yearly'
      ? yearlyPeriod(billingStartDay, today)
      : monthlyPeriod(billingStartDay, today)
  const periodEndExclusive = addDaysToCalendarDate(periodEnd, 1)

  return {
    periodStart: formatYmd(periodStart),
    periodEnd: formatYmd(periodEnd),
    periodStartUtcIso: taipeiMidnightToUtcIso(periodStart),
    periodEndExclusiveUtcIso: taipeiMidnightToUtcIso(periodEndExclusive),
  }
}
