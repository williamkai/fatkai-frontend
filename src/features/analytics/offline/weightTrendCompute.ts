/**
 * 對照後端 `app/features/health/utils/weight_trend.py`（純計算）與
 * `app/use_cases/health/get_weight_trend.py`（組裝與四捨五入），逐函式 port，供本機優先裝置
 * 由體態本地鏡像直接算出跟 `GET /v1/body-metrics/trend` 同形狀的結果，不用打後端。
 *
 * 後端以 Decimal 全程不捨入、只在輸出時 ROUND_HALF_UP 到 2 位；這裡用 number，為了不讓二進位浮點
 * 雜訊把「剛好落在 .xx5」的值推到錯誤那側，所有輸出與門檻比較前先 `clean`（捨入到 10 位）去雜訊。
 *
 * 後端只撈 [start_date − 28 天, end_date] 的紀錄建序列（EWMA 從該區間第一筆起遞推、週統計也只看
 * 這個序列），本機必須用同一個範圍，否則 trend 會因為多看了更早的資料而與線上不同。
 */
import type { BodyGoalType } from '@/features/body-metric/types'
import { addDaysToYmd } from '@/core/utils/date'
import { cleanFloat as clean, roundHalfUp } from '@/core/utils/numeric'
import { dedupeBodyMetricByDate } from '@/features/body-metric/offline/dedupeByDate'
import type { BodyMetricMirrorRecord } from '@/features/body-metric/offline/types'
import type {
  WeightTrendCurrent,
  WeightTrendDaily,
  WeightTrendDayFlag,
  WeightTrendGoal,
  WeightTrendGoalReason,
  WeightTrendRateClass,
  WeightTrendResponse,
  WeightTrendWeekly,
} from '../types'

// 對齊後端 `app/features/health/constants.py`
const MIN_SAMPLES = 4
const AVG_WINDOW_DAYS = 7
const EWMA_ALPHA = 0.1
const FLUCTUATION_KG = 1.0
const PLATEAU_LOOKBACK_DAYS = 21
const PLATEAU_TOLERANCE_KG = 0.2
const SHORT_RATE_DAYS = 14
const LONG_RATE_DAYS = 28
const LOOKBACK_DAYS = 28
const ETA_SPEED_BAND = 0.2
const RATE_VERY_SLOW_PCT = 0.25
const RATE_SLOW_PCT = 0.5
const RATE_MODERATE_PCT = 1.0

const DAYS_PER_WEEK = 7
const OUTPUT_PLACES = 2

/** 體重序列：YYYY-MM-DD → kg，一天最多一筆（對照後端 `WeightSeries`） */
export type WeightSeries = Map<string, number>

export interface WeightTrendProfileSnapshot {
  targetWeightKg: number | null
  /** 個人檔案的目標類型；沒有（或 maintain）時只認「剛好等於目標」才算達成 */
  goalType?: BodyGoalType | null
}

function round2(value: number): number {
  return roundHalfUp(clean(value), OUTPUT_PLACES)
}

function round2Opt(value: number | null): number | null {
  return value === null ? null : round2(value)
}

function sum(values: number[]): number {
  return values.reduce((acc, v) => acc + v, 0)
}

function parseYmdUtc(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number)
  return Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1)
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

function diffDays(later: string, earlier: string): number {
  return Math.round((parseYmdUtc(later) - parseYmdUtc(earlier)) / MS_PER_DAY)
}

/** 含 day 往前共 windowDays 個曆日（對照 `_days_back`） */
function daysBack(day: string, windowDays: number): string[] {
  return Array.from({ length: windowDays }, (_, i) => addDaysToYmd(day, -i))
}

/** 週一為起點（對照 `_week_start`） */
function weekStart(day: string): string {
  const weekdayMonZero = (new Date(parseYmdUtc(day)).getUTCDay() + 6) % 7
  return addDaysToYmd(day, -weekdayMonZero)
}

export function windowAverage(
  weights: WeightSeries,
  day: string,
  windowDays = AVG_WINDOW_DAYS,
): { avg: number | null; count: number } {
  const values = daysBack(day, windowDays)
    .filter((d) => weights.has(d))
    .map((d) => weights.get(d) as number)
  if (values.length < MIN_SAMPLES) return { avg: null, count: values.length }
  return { avg: sum(values) / values.length, count: values.length }
}

/** 自首筆紀錄起遞推 EWMA，回傳 start~end 每日趨勢；缺紀錄日沿用前一日，首筆紀錄前無值 */
export function buildEwmaTrend(
  weights: WeightSeries,
  start: string,
  end: string,
): Map<string, number> {
  const trend = new Map<string, number>()
  if (weights.size === 0) return trend
  const first = [...weights.keys()].sort()[0] as string
  let current: number | null = null
  let day = first < start ? first : start
  while (day <= end) {
    const weight = weights.get(day)
    if (weight !== undefined) {
      current = current === null ? weight : current + EWMA_ALPHA * (weight - current)
    }
    if (current !== null && day >= start) trend.set(day, current)
    day = addDaysToYmd(day, 1)
  }
  return trend
}

export function flagDeviation(deviation: number | null): WeightTrendDayFlag | null {
  if (deviation !== null && Math.abs(clean(deviation)) > FLUCTUATION_KG) {
    return 'likely_water_fluctuation'
  }
  return null
}

/** end 往前 windowDays 天內的最小平方法斜率；減重為正、增重為負（kg/週） */
export function regressionLossRateKgPerWeek(
  weights: WeightSeries,
  end: string,
  windowDays: number,
): number | null {
  const points = daysBack(end, windowDays)
    .filter((d) => weights.has(d))
    .map((d) => ({ x: diffDays(d, end), y: weights.get(d) as number }))
  if (points.length < MIN_SAMPLES) return null
  const n = points.length
  const meanX = sum(points.map((p) => p.x)) / n
  const meanY = sum(points.map((p) => p.y)) / n
  const varX = sum(points.map((p) => (p.x - meanX) ** 2))
  if (varX === 0) return null
  const cov = sum(points.map((p) => (p.x - meanX) * (p.y - meanY)))
  // 避免 -0 讓下游 JSON／斷言出現 "-0"
  return -(cov / varX) * DAYS_PER_WEEK + 0
}

export function classifyRate(pctPerWeek: number): WeightTrendRateClass {
  const pct = clean(pctPerWeek)
  if (pct < 0) return 'gaining'
  if (pct < RATE_VERY_SLOW_PCT) return 'very_slow'
  if (pct < RATE_SLOW_PCT) return 'slow'
  if (pct <= RATE_MODERATE_PCT) return 'moderate'
  return 'fast'
}

/** 今日 7 日平均 ≥ 21 天前 7 日平均 − 容許值才算停滯；任一端資料不足一律 false */
export function isPlateau(weights: WeightSeries, today: string): boolean {
  const current = windowAverage(weights, today).avg
  const earlier = windowAverage(weights, addDaysToYmd(today, -PLATEAU_LOOKBACK_DAYS)).avg
  if (current === null || earlier === null) return false
  return clean(current) >= clean(earlier - PLATEAU_TOLERANCE_KG)
}

function weekValues(weights: WeightSeries, weekStartYmd: string): number[] {
  return Array.from({ length: DAYS_PER_WEEK }, (_, i) => addDaysToYmd(weekStartYmd, i))
    .filter((d) => weights.has(d))
    .map((d) => weights.get(d) as number)
}

function weekStat(weights: WeightSeries, weekStartYmd: string): WeightTrendWeekly | null {
  const values = weekValues(weights, weekStartYmd)
  if (values.length === 0) return null
  const avg = sum(values) / values.length
  const previous = weekValues(weights, addDaysToYmd(weekStartYmd, -DAYS_PER_WEEK))
  let changeKg: number | null = null
  let changePct: number | null = null
  if (previous.length > 0) {
    const prevAvg = sum(previous) / previous.length
    changeKg = avg - prevAvg
    changePct = (changeKg / prevAvg) * 100
  }
  return {
    week_start: weekStartYmd,
    avg: round2(avg),
    min: Math.min(...values),
    max: Math.max(...values),
    count: values.length,
    change_kg: round2Opt(changeKg),
    change_pct: round2Opt(changePct),
    low_confidence: values.length < MIN_SAMPLES,
  }
}

/** start~end 涵蓋的每個週（週一起算）統計；整週紀錄皆納入，含 start 之前的同週資料 */
export function weeklyStats(
  weights: WeightSeries,
  start: string,
  end: string,
): WeightTrendWeekly[] {
  const result: WeightTrendWeekly[] = []
  let current = weekStart(start)
  while (current <= end) {
    const stat = weekStat(weights, current)
    if (stat) result.push(stat)
    current = addDaysToYmd(current, DAYS_PER_WEEK)
  }
  return result
}

interface GoalEta {
  remainingKg: number
  etaEarliest: string | null
  etaLatest: string | null
  reason: WeightTrendGoalReason | null
}

/** 後端 `datetime.date` 的年份上限；超過視為溢位（對照後端 `_date_after_weeks` 的 OverflowError） */
const MAX_ETA_YEAR = 9999

/** 溢位（年份超過上限或日期無效，斜率趨近 0 時預估週數會大到失控）回傳 null，不輸出 NaN-NaN-NaN */
function dateAfterWeeks(today: string, weeks: number): string | null {
  const days = roundHalfUp(clean(weeks * DAYS_PER_WEEK), 0)
  if (!Number.isFinite(days) || Math.abs(days) > 3_000_000) return null
  const result = addDaysToYmd(today, days)
  const year = Number(result.slice(0, 4))
  return /^\d{4}-\d{2}-\d{2}$/.test(result) && year <= MAX_ETA_YEAR ? result : null
}

/** remaining = 趨勢體重 - 目標；cut 要往下、bulk 要往上，越過目標即視為達成（對照後端 `_is_overshot`） */
function isOvershot(remaining: number, goalType: BodyGoalType | null): boolean {
  if (goalType === 'cut') return clean(remaining) <= 0
  if (goalType === 'bulk') return clean(remaining) >= 0
  return false
}

/** 以回歸速度 ±20% 預估達標日期範圍；方向不符或資料不足時回傳原因 */
export function estimateGoalEta(
  trendWeight: number,
  target: number,
  lossRateKgPerWeek: number | null,
  today: string,
  goalType: BodyGoalType | null = null,
): GoalEta {
  const remaining = trendWeight - target
  if (clean(remaining) === 0 || isOvershot(remaining, goalType)) {
    return { remainingKg: remaining, etaEarliest: null, etaLatest: null, reason: 'goal_reached' }
  }
  if (lossRateKgPerWeek === null) {
    return {
      remainingKg: remaining,
      etaEarliest: null,
      etaLatest: null,
      reason: 'insufficient_data',
    }
  }
  if (clean(remaining * lossRateKgPerWeek) <= 0) {
    return { remainingKg: remaining, etaEarliest: null, etaLatest: null, reason: 'wrong_direction' }
  }
  const fast = remaining / (lossRateKgPerWeek * (1 + ETA_SPEED_BAND))
  const slow = remaining / (lossRateKgPerWeek * (1 - ETA_SPEED_BAND))
  const etaEarliest = dateAfterWeeks(today, fast)
  const etaLatest = dateAfterWeeks(today, slow)
  if (etaEarliest === null || etaLatest === null) {
    // 回歸斜率趨近 0 時預估日期溢位：視為無法預估（對照後端 33c3bfc），而非輸出壞日期
    return {
      remainingKg: remaining,
      etaEarliest: null,
      etaLatest: null,
      reason: 'insufficient_data',
    }
  }
  return { remainingKg: remaining, etaEarliest, etaLatest, reason: null }
}

function buildDaily(
  weights: WeightSeries,
  trend: Map<string, number>,
  start: string,
  end: string,
): WeightTrendDaily[] {
  const rows: WeightTrendDaily[] = []
  let day = start
  while (day <= end) {
    const { avg } = windowAverage(weights, day)
    const weight = weights.get(day) ?? null
    const prevTrend = trend.get(addDaysToYmd(day, -1)) ?? null
    const deviation = weight !== null && prevTrend !== null ? weight - prevTrend : null
    rows.push({
      record_date: day,
      weight,
      avg_7d: round2Opt(avg),
      low_confidence: avg === null,
      trend: round2Opt(trend.get(day) ?? null),
      deviation: round2Opt(deviation),
      flag: flagDeviation(deviation),
    })
    day = addDaysToYmd(day, 1)
  }
  return rows
}

function buildCurrent(
  weights: WeightSeries,
  trendWeight: number | null,
  end: string,
): WeightTrendCurrent {
  const avg7d = windowAverage(weights, end).avg
  const rate14 = regressionLossRateKgPerWeek(weights, end, SHORT_RATE_DAYS)
  const rate28 = regressionLossRateKgPerWeek(weights, end, LONG_RATE_DAYS)
  const ratePct =
    rate28 !== null && trendWeight !== null && trendWeight !== 0
      ? (rate28 / trendWeight) * 100
      : null
  return {
    trend_weight: round2Opt(trendWeight),
    avg_7d: round2Opt(avg7d),
    rate_14d_kg_per_week: round2Opt(rate14),
    rate_28d_kg_per_week: round2Opt(rate28),
    rate_pct_per_week: round2Opt(ratePct),
    rate_class: ratePct !== null ? classifyRate(ratePct) : null,
    is_plateau: isPlateau(weights, end),
  }
}

function buildGoal(
  target: number | null,
  goalType: BodyGoalType | null,
  trendWeight: number | null,
  weights: WeightSeries,
  end: string,
): WeightTrendGoal | null {
  if (target === null) return null
  if (trendWeight === null) {
    return {
      target,
      remaining_kg: null,
      eta_earliest: null,
      eta_latest: null,
      reason: 'no_trend_weight',
    }
  }
  const rate28 = regressionLossRateKgPerWeek(weights, end, LONG_RATE_DAYS)
  const eta = estimateGoalEta(trendWeight, target, rate28, end, goalType)
  return {
    target,
    remaining_kg: round2(eta.remainingKg),
    eta_earliest: eta.etaEarliest,
    eta_latest: eta.etaLatest,
    reason: eta.reason,
  }
}

/**
 * 本機鏡像 → 每日一筆的體重序列，只取 [fetchStart, end]。
 * - 排除待同步刪除（使用者已刪掉）。
 * - 同日多列（離線補登撞到伺服器已有紀錄，推送 409 變 conflict）：後端每日只有一筆，故優先取
 *   已在伺服器的列（serverId 非 null），再比 localRevision 取較新者，與線上看到的一致。
 */
export function buildWeightSeries(
  records: BodyMetricMirrorRecord[],
  fetchStart: string,
  end: string,
): WeightSeries {
  const inRange = records.filter((r) => r.recordDate >= fetchStart && r.recordDate <= end)
  return new Map(dedupeBodyMetricByDate(inRange).map((r) => [r.recordDate, r.weight]))
}

/** 對照 `GetWeightTrendUseCase.execute`：目標體重取個人檔案快照（第一版不支援覆寫） */
export function computeWeightTrend(
  bodyMetricRecords: BodyMetricMirrorRecord[],
  profile: WeightTrendProfileSnapshot | null,
  startDate: string,
  endDate: string,
): WeightTrendResponse {
  const fetchStart = addDaysToYmd(startDate, -LOOKBACK_DAYS)
  const weights = buildWeightSeries(bodyMetricRecords, fetchStart, endDate)
  const trend = buildEwmaTrend(weights, fetchStart, endDate)
  const trendAtEnd = trend.get(endDate) ?? null

  return {
    daily: buildDaily(weights, trend, startDate, endDate),
    weekly: weeklyStats(weights, startDate, endDate),
    current: buildCurrent(weights, trendAtEnd, endDate),
    goal: buildGoal(
      profile?.targetWeightKg ?? null,
      profile?.goalType ?? null,
      trendAtEnd,
      weights,
      endDate,
    ),
  }
}
