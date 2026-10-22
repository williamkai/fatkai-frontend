/**
 * 對照後端 `DietLogService.get_diet_log_analytics`（含 `_build_range_meta`/`_build_stats`/
 * `_build_by_month`），逐函式 port，供本機優先模式下由 `diet_log_mirror` 直接算出跟 API
 * 一樣形狀的區間飲食分析，不用打後端。
 */
import { getInclusiveCalendarDaySpan, toTpeCalendarDateYmd } from '@/core/utils/date'
import { cleanFloat, roundHalfUp } from '@/core/utils/numeric'
import type {
  DietAnalyticsDailyRow,
  DietAnalyticsMonthBucket,
  DietAnalyticsRangeMeta,
  DietAnalyticsResponse,
  DietAnalyticsStats,
} from '../types'
import type { DietLogMirrorRecord } from '@/features/diet-log/offline/types'

function selectRecordsInRange(
  records: DietLogMirrorRecord[],
  startDate: string,
  endDate: string,
): DietLogMirrorRecord[] {
  return records.filter((record) => {
    const day = toTpeCalendarDateYmd(record.recordAt)
    return day >= startDate && day <= endDate
  })
}

function sumField(
  records: DietLogMirrorRecord[],
  selector: (r: DietLogMirrorRecord) => number,
): number {
  return cleanFloat(records.reduce((sum, record) => sum + selector(record), 0))
}

/**
 * `_daily_summary_grouped_select` 依台北曆日分組加總；`daily` 依 target_date 新→舊排序。
 * 對齊後端 `get_daily_summary_rows`，飲食分析（區間）與熱量平衡洞察共用同一份分組邏輯。
 */
export function buildDailyRows(records: DietLogMirrorRecord[]): DietAnalyticsDailyRow[] {
  const byDate = new Map<string, DietLogMirrorRecord[]>()
  for (const record of records) {
    // 待同步刪除的紀錄使用者已經刪掉，不計入加總
    if (record.syncStatus === 'pending_delete') continue
    const day = toTpeCalendarDateYmd(record.recordAt)
    const bucket = byDate.get(day)
    if (bucket) {
      bucket.push(record)
    } else {
      byDate.set(day, [record])
    }
  }

  const rows = Array.from(byDate.entries()).map(([targetDate, dayRecords]) => ({
    target_date: targetDate,
    total_calories: roundHalfUp(
      sumField(dayRecords, (r) => r.loggedCalories),
      1,
    ),
    total_protein: roundHalfUp(
      sumField(dayRecords, (r) => r.loggedProtein),
      2,
    ),
    total_fat: roundHalfUp(
      sumField(dayRecords, (r) => r.loggedFat),
      2,
    ),
    total_carbohydrates: roundHalfUp(
      sumField(dayRecords, (r) => r.loggedCarbs),
      2,
    ),
    total_sodium: roundHalfUp(
      sumField(dayRecords, (r) => r.loggedSodium),
      0,
    ),
  }))

  rows.sort((a, b) => b.target_date.localeCompare(a.target_date))
  return rows
}

function coverageRatio(loggedDays: number, calendarDays: number): number | null {
  if (calendarDays <= 0) return null
  return roundHalfUp(cleanFloat(loggedDays / calendarDays), 2)
}

function buildRangeMeta(
  startDate: string,
  endDate: string,
  loggedDayCount: number,
): DietAnalyticsRangeMeta {
  const calendarDayCount = getInclusiveCalendarDaySpan(startDate, endDate)
  return {
    start_date: startDate,
    end_date: endDate,
    calendar_day_count: calendarDayCount,
    logged_day_count: loggedDayCount,
    log_coverage_ratio: coverageRatio(loggedDayCount, calendarDayCount),
  }
}

function average(
  daily: DietAnalyticsDailyRow[],
  selector: (row: DietAnalyticsDailyRow) => number,
): number | null {
  if (daily.length === 0) return null
  const total = daily.reduce((sum, row) => sum + selector(row), 0)
  return roundHalfUp(cleanFloat(total / daily.length), 2)
}

function buildStats(daily: DietAnalyticsDailyRow[]): DietAnalyticsStats {
  return {
    avg_calories_per_logged_day: average(daily, (row) => row.total_calories),
    avg_protein_per_logged_day: average(daily, (row) => row.total_protein),
    avg_fat_per_logged_day: average(daily, (row) => row.total_fat),
    avg_carbohydrates_per_logged_day: average(daily, (row) => row.total_carbohydrates),
    avg_sodium_per_logged_day: average(daily, (row) => row.total_sodium),
  }
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

/** 查詢區間跟指定曆月的重疊天數；邊界月可能小於當月完整天數 */
function calendarDaysInMonthOverlap(
  rangeStart: string,
  rangeEnd: string,
  year: number,
  month: number,
): number {
  const pad = (n: number): string => String(n).padStart(2, '0')
  const monthFirst = `${year}-${pad(month)}-01`
  const monthLast = `${year}-${pad(month)}-${pad(daysInMonth(year, month))}`
  const overlapStart = rangeStart > monthFirst ? rangeStart : monthFirst
  const overlapEnd = rangeEnd < monthLast ? rangeEnd : monthLast
  if (overlapStart > overlapEnd) return 0
  return getInclusiveCalendarDaySpan(overlapStart, overlapEnd)
}

/** 依曆月分組計算覆蓋率與各營養素平均；依 (year, month) 由舊到新排序，跟 daily 相反 */
function buildByMonth(
  startDate: string,
  endDate: string,
  daily: DietAnalyticsDailyRow[],
): DietAnalyticsMonthBucket[] {
  const byMonth = new Map<string, DietAnalyticsDailyRow[]>()
  for (const row of daily) {
    const [year, month] = row.target_date.split('-')
    const key = `${year}-${month}`
    const bucket = byMonth.get(key)
    if (bucket) {
      bucket.push(row)
    } else {
      byMonth.set(key, [row])
    }
  }

  const keys = Array.from(byMonth.keys()).sort()
  return keys.map((key) => {
    const [yearStr, monthStr] = key.split('-')
    const year = Number(yearStr)
    const month = Number(monthStr)
    const monthDays = byMonth.get(key) ?? []
    const calendarDayCount = calendarDaysInMonthOverlap(startDate, endDate, year, month)
    const loggedDayCount = monthDays.length

    return {
      year,
      month,
      calendar_day_count: calendarDayCount,
      logged_day_count: loggedDayCount,
      log_coverage_ratio: coverageRatio(loggedDayCount, calendarDayCount),
      avg_calories_per_logged_day: average(monthDays, (row) => row.total_calories),
      avg_protein_per_logged_day: average(monthDays, (row) => row.total_protein),
      avg_fat_per_logged_day: average(monthDays, (row) => row.total_fat),
      avg_carbohydrates_per_logged_day: average(monthDays, (row) => row.total_carbohydrates),
      avg_sodium_per_logged_day: average(monthDays, (row) => row.total_sodium),
    }
  })
}

const EMPTY_STATS: DietAnalyticsStats = {
  avg_calories_per_logged_day: null,
  avg_protein_per_logged_day: null,
  avg_fat_per_logged_day: null,
  avg_carbohydrates_per_logged_day: null,
  avg_sodium_per_logged_day: null,
}

export function computeDietAnalytics(
  records: DietLogMirrorRecord[],
  startDate: string,
  endDate: string,
): DietAnalyticsResponse {
  const daily = buildDailyRows(selectRecordsInRange(records, startDate, endDate))
  const meta = buildRangeMeta(startDate, endDate, daily.length)

  if (daily.length === 0) {
    return { meta, daily: [], stats: EMPTY_STATS, by_month: [] }
  }

  return {
    meta,
    daily,
    stats: buildStats(daily),
    by_month: buildByMonth(startDate, endDate, daily),
  }
}
