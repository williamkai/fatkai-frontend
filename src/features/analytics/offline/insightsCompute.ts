/**
 * 對照後端 `app/use_cases/insights/get_energy_balance_insights.py`，逐函式 port（去掉底線前綴、
 * 改駝峰命名），供本機優先模式下由體態/飲食本地鏡像直接算出跟 API 一樣形狀的熱量平衡洞察，
 * 不用打後端。放在 `analytics/offline/`：跟後端把這個 use case 放在跨功能專屬的
 * `app/use_cases/insights/`（不放進 health/ 或 nutrition/）是同樣的理由——analytics 本來就是
 * 這個領域概念的擁有者（composable/types/verdict 常數都在這裡）。
 *
 * 資料流（對照後端 execute）：
 *   body_in_query（查詢區間內體態，依 recordDate 升冪）→ 有效區間、實測體重、weight 摘要
 *   body_for_locf（迄日以前全部體態，依 recordDate 升冪）→ LOCF → 每日 target_kcal
 *   飲食日加總（buildDailyRows，來自 diet-log/offline/analyticsCompute.ts）→ 每日 consumed
 *   合併 → daily[] → energy / weight / reference / verdict / goal_progress / tdee_calibration
 *
 * 名詞對照（跟後端 docstring 一致）：
 *   LOCF：某天若沒有新體態，目標熱量沿用「該日及以前最近一筆」體態快照的 target_calories 或 tdee。
 *   recorded／adjusted：熱量雙軌，recorded 只算有真實飲食紀錄的日子，adjusted 含缺日補值。
 *   balance_kcal：當日攝取 − 當日計畫目標，供遵從度/verdict，不用於體重推估。
 *   projected_weight_kg：錨定推估，last_body 前用 start_weight 當錨點、之後改用 last_measured_weight。
 */
import { addDaysToYmd, getInclusiveCalendarDaySpan } from '@/core/utils/date'
import { roundHalfUp } from '@/core/utils/numeric'
import type { BodyMetricMirrorRecord } from '@/features/body-metric/offline/types'
import type { BodyGoalType } from '@/features/user/types'
import { buildDailyRows } from '@/features/diet-log/offline/analyticsCompute'
import type { DietLogMirrorRecord } from '@/features/diet-log/offline/types'
import type {
  ConsumedSource,
  DietAnalyticsDailyRow,
  EnergyBalanceInsightsResponse,
  InsightsDailyPoint,
  InsightsEnergySummary,
  InsightsEnergyTrack,
  InsightsGoalProgress,
  InsightsGoalProjectionPoint,
  InsightsGoalStatus,
  InsightsMeta,
  InsightsReference,
  InsightsReferenceTrack,
  InsightsTdeeCalibration,
  InsightsTdeeConfidence,
  InsightsVerdict,
  InsightsWeightSummary,
} from '../types'

/** 對齊後端 `TDEE_CALIBRATION_DELTA_THRESHOLD`：反推 TDEE 跟公式日均差距超過這個門檻才視為偏高/偏低 */
const TDEE_CALIBRATION_DELTA_THRESHOLD = 200

/** 對齊後端 `GOAL_PROJECTION_MAX_CALENDAR_DAYS`：達標推估延伸線最長畫多久 */
const GOAL_PROJECTION_MAX_CALENDAR_DAYS = 180

/** 換算常數 (kcal/kg)，對齊後端 `app/shared/constants.py::KCAL_PER_KG_FAT` */
export const KCAL_PER_KG_FAT = 7700

// ─── 內部型別（對齊後端 dataclass）──────────────────────────────────────────────

interface EffectiveWindow {
  queryStart: string
  queryEnd: string
  effectiveStart: string
  effectiveEnd: string
  effectiveCalendarDays: number
  bodyLogsInQuery: BodyMetricMirrorRecord[]
  firstBodyDate: string | null
  lastBodyDate: string | null
  daysAfterLastBody: number
  canCompareWeight: boolean
  canComputeEnergy: boolean
}

interface TargetSnapshot {
  targetKcal: number | null
  formulaTdeeKcal: number | null
  targetBodyRecordDate: string | null
  bmrKcal: number | null
}

interface ConsumedMaps {
  consumedByDate: Map<string, number>
  avgConsumedKcal: number | null
  dietRecordedDays: number
  dietImputedDays: number
}

// ─── 資料窗口（對齊 `_load_daily_series` 步驟 1-6 的前半）──────────────────────────

/** 對齊 `_iter_calendar_days`：產生 [start, end] 每一個曆日（含首尾） */
export function iterCalendarDays(start: string, end: string): string[] {
  if (end < start) return []
  const days: string[] = []
  let current = start
  while (current <= end) {
    days.push(current)
    current = addDaysToYmd(current, 1)
  }
  return days
}

/**
 * 對齊 `_resolve_effective_window`：決定「實際從哪天開始算」與體態相關旗標。
 * effective_start = max(查詢起日, 區間內第一筆體態日)；若區間內無體態則 = 查詢起日。
 * effective_end = 查詢迄日（含最後體態之後的推估延續）。
 */
export function resolveEffectiveWindow(
  queryStart: string,
  queryEnd: string,
  bodyLogsInQuery: BodyMetricMirrorRecord[],
): EffectiveWindow {
  const firstBodyDate = bodyLogsInQuery.length > 0 ? (bodyLogsInQuery[0]?.recordDate ?? null) : null
  const lastBodyDate =
    bodyLogsInQuery.length > 0
      ? (bodyLogsInQuery[bodyLogsInQuery.length - 1]?.recordDate ?? null)
      : null
  const effectiveStart = firstBodyDate
    ? queryStart > firstBodyDate
      ? queryStart
      : firstBodyDate
    : queryStart
  const effectiveEnd = queryEnd
  const effectiveCalendarDays =
    effectiveEnd >= effectiveStart ? iterCalendarDays(effectiveStart, effectiveEnd).length : 0
  const daysAfterLastBody =
    lastBodyDate && effectiveEnd > lastBodyDate
      ? iterCalendarDays(lastBodyDate, effectiveEnd).length - 1
      : 0

  return {
    queryStart,
    queryEnd,
    effectiveStart,
    effectiveEnd,
    effectiveCalendarDays,
    bodyLogsInQuery,
    firstBodyDate,
    lastBodyDate,
    daysAfterLastBody,
    canCompareWeight: bodyLogsInQuery.length >= 2,
    canComputeEnergy: false,
  }
}

/**
 * 對齊 `_apply_can_compute_energy`：檢查有效區間「每一天」是否都有非 null 的 LOCF target_kcal。
 * 任一曆日無法取得目標熱量則 canComputeEnergy=false。
 */
export function applyCanComputeEnergy(
  window: EffectiveWindow,
  effectiveDays: string[],
  locf: Map<string, TargetSnapshot>,
): EffectiveWindow {
  if (effectiveDays.length === 0) return window
  if (window.firstBodyDate === null) return { ...window, canComputeEnergy: false }
  const canCompute = effectiveDays.every((day) => {
    const snap = locf.get(day)
    return snap !== undefined && snap.targetKcal !== null
  })
  return { ...window, canComputeEnergy: canCompute }
}

/**
 * 對齊 `_build_locf_series`：為有效區間每個曆日填入目標熱量。
 * 演算法（升序掃體態）：對每個 day，沿用 recordDate <= day 的最後一筆體態；
 * targetKcal = 該筆的 targetCalories，若無則用 tdee（`!= null` 判斷，0 是合法值）。
 */
export function buildLocfSeries(
  bodyLogsSorted: BodyMetricMirrorRecord[],
  days: string[],
): Map<string, TargetSnapshot> {
  const result = new Map<string, TargetSnapshot>()
  if (bodyLogsSorted.length === 0 || days.length === 0) return result

  let idx = 0
  let current: BodyMetricMirrorRecord | null = null
  for (const day of days) {
    while (idx < bodyLogsSorted.length && (bodyLogsSorted[idx]?.recordDate ?? '') <= day) {
      current = bodyLogsSorted[idx] ?? null
      idx += 1
    }
    if (current === null) continue
    const targetKcal = current.targetCalories ?? current.tdee
    result.set(day, {
      targetKcal: targetKcal != null ? roundHalfUp(targetKcal, 1) : null,
      formulaTdeeKcal: current.tdee != null ? roundHalfUp(current.tdee, 2) : null,
      targetBodyRecordDate: current.recordDate,
      bmrKcal: current.bmr != null ? roundHalfUp(current.bmr, 2) : null,
    })
  }
  return result
}

/**
 * 對齊 `_build_consumed_maps`：把飲食日加總列轉成「日期 → 總攝取」並算平均。
 * `dietDailyRows` 由 `buildDailyRows`（diet-log/offline/analyticsCompute.ts）取得，
 * 跟飲食分析（區間）共用同一份「依台北曆日分組加總」邏輯。
 */
export function buildConsumedMaps(
  dietDailyRows: DietAnalyticsDailyRow[],
  window: EffectiveWindow,
): ConsumedMaps {
  const consumedByDate = new Map<string, number>()
  for (const row of dietDailyRows) {
    if (row.target_date >= window.effectiveStart && row.target_date <= window.effectiveEnd) {
      consumedByDate.set(row.target_date, row.total_calories)
    }
  }

  const recordedValues = Array.from(consumedByDate.values())
  const avgConsumedKcal =
    recordedValues.length > 0
      ? roundHalfUp(
          recordedValues.reduce((sum, value) => sum + value, 0) / recordedValues.length,
          2,
        )
      : null

  return {
    consumedByDate,
    avgConsumedKcal,
    dietRecordedDays: consumedByDate.size,
    dietImputedDays: 0,
  }
}

// ─── 逐日資料（daily[]，圖表核心；對齊 `_build_daily_points` 一組函式）───────────────

interface DayContext {
  consumedMaps: ConsumedMaps
  bodyByDate: Map<string, BodyMetricMirrorRecord>
  window: EffectiveWindow
  lastBodyDate: string | null
  startWeight: number | null
  lastMeasuredWeight: number | null
}

/** 對齊 `_sum_balance_after_last_body`：僅加總 day > lastBodyDate 的 (consumed - formulaTdee) */
export function sumBalanceAfterLastBody(daily: InsightsDailyPoint[], lastBodyDate: string): number {
  let total = 0
  for (const point of daily) {
    if (point.target_date <= lastBodyDate) continue
    if (point.consumed_kcal === null || point.formula_tdee_kcal === null) continue
    total += point.consumed_kcal - point.formula_tdee_kcal
  }
  return total
}

/** 對齊 `_has_unknown_extension_intake`：延伸區（day > lastBodyDate）是否有任何一天沒有可用攝取 */
export function hasUnknownExtensionIntake(
  daily: InsightsDailyPoint[],
  lastBodyDate: string,
): boolean {
  return daily.some((point) => point.target_date > lastBodyDate && point.consumed_kcal === null)
}

/** 對齊 `_projected_weight_from_balance`：錨定體重 + 熱量差換算體重變化（7700 kcal/kg） */
export function projectedWeightFromBalance(anchorWeight: number, balanceKcal: number): number {
  return roundHalfUp(anchorWeight + balanceKcal / KCAL_PER_KG_FAT, 2)
}

/**
 * 對齊 `_resolve_day_consumed`：決定當日 consumed_kcal 來源；有紀錄用紀錄，沒紀錄但可補值 →
 * imputed，否則 null（後端這個函式雖然收 `snap` 參數但函式體從未使用，port 時不留這個死參數）。
 */
export function resolveDayConsumed(
  day: string,
  consumedMaps: ConsumedMaps,
  targetKcal: number | null,
): [number | null, ConsumedSource | null] {
  const recorded = consumedMaps.consumedByDate.get(day)
  if (recorded !== undefined) return [recorded, 'recorded']
  if (consumedMaps.avgConsumedKcal !== null && targetKcal !== null) {
    return [consumedMaps.avgConsumedKcal, 'imputed']
  }
  return [null, null]
}

/**
 * 對齊 `_accumulate_day_balance`：更新累積熱量差，並算出當日 projected_weight_kg
 * （體重推估曲線核心，兩段式錨點：last_body 前用 start_weight、之後改用 last_measured_weight）。
 * 回傳 [projectedWeightKg, 更新後 cumBalanceVsMaintenance, 更新後 cumBalanceAfterLastBody]。
 */
export function accumulateDayBalance(
  day: string,
  consumedKcal: number | null,
  formulaTdeeKcal: number | null,
  ctx: DayContext,
  cumBalanceVsMaintenance: number,
  cumBalanceAfterLastBody: number,
): [number | null, number, number] {
  const lastBodyDate = ctx.lastBodyDate
  let nextCumBalanceVsMaintenance = cumBalanceVsMaintenance
  let nextCumBalanceAfterLastBody = cumBalanceAfterLastBody

  if (consumedKcal !== null && formulaTdeeKcal !== null) {
    const dayBalanceVsMaintenance = consumedKcal - formulaTdeeKcal
    nextCumBalanceVsMaintenance += dayBalanceVsMaintenance
    if (lastBodyDate !== null && day > lastBodyDate) {
      nextCumBalanceAfterLastBody += dayBalanceVsMaintenance
    }
  }

  let projectedWeightKg: number | null = null
  if (ctx.window.canComputeEnergy) {
    if (lastBodyDate !== null && day > lastBodyDate && ctx.lastMeasuredWeight !== null) {
      // 延伸區該日沒有可用攝取：未知攝取不可當成零熱量差，不輸出投影（對齊後端 L-072）
      if (consumedKcal !== null) {
        projectedWeightKg = projectedWeightFromBalance(
          ctx.lastMeasuredWeight,
          nextCumBalanceAfterLastBody,
        )
      }
    } else if (ctx.startWeight !== null) {
      projectedWeightKg = projectedWeightFromBalance(ctx.startWeight, nextCumBalanceVsMaintenance)
    }
  }

  return [projectedWeightKg, nextCumBalanceVsMaintenance, nextCumBalanceAfterLastBody]
}

/** 對齊 `_compute_day_point`：算單一曆日的資料列（`buildDailyPoints` 迴圈主體抽出） */
export function computeDayPoint(
  day: string,
  snap: TargetSnapshot | undefined,
  ctx: DayContext,
  cumBalanceVsMaintenance: number,
  cumBalanceAfterLastBody: number,
): [InsightsDailyPoint, number, number] {
  const targetKcal = snap ? snap.targetKcal : null
  const targetBodyDate = snap ? snap.targetBodyRecordDate : null
  const formulaTdeeKcal = snap ? snap.formulaTdeeKcal : null
  const bmrKcal = snap ? snap.bmrKcal : null

  const [consumedKcal, consumedSource] = resolveDayConsumed(day, ctx.consumedMaps, targetKcal)

  let balanceKcal: number | null = null
  if (consumedKcal !== null && targetKcal !== null) {
    balanceKcal = roundHalfUp(consumedKcal - targetKcal, 2)
  }

  const [projectedWeightKg, nextCumBalanceVsMaintenance, nextCumBalanceAfterLastBody] =
    accumulateDayBalance(
      day,
      consumedKcal,
      formulaTdeeKcal,
      ctx,
      cumBalanceVsMaintenance,
      cumBalanceAfterLastBody,
    )

  const weightKg = ctx.bodyByDate.get(day)?.weight ?? null
  const isAfterLastBody = ctx.lastBodyDate !== null && day > ctx.lastBodyDate

  const point: InsightsDailyPoint = {
    target_date: day,
    consumed_kcal: consumedKcal,
    consumed_source: consumedSource,
    target_kcal: targetKcal,
    target_body_record_date: targetBodyDate,
    is_after_last_body: isAfterLastBody,
    balance_kcal: balanceKcal,
    weight_kg: weightKg,
    projected_weight_kg: projectedWeightKg,
    formula_tdee_kcal: formulaTdeeKcal,
    bmr_kcal: bmrKcal,
    calibrated_target_kcal: null,
  }
  return [point, nextCumBalanceVsMaintenance, nextCumBalanceAfterLastBody]
}

/**
 * 對齊 `_build_daily_points`：組有效區間內「每一天」的綜合資料列（圖表核心）。
 * 合併來源：locf → target_kcal；consumedMaps → consumed_kcal；bodyLogsInQuery → 當天
 * weight_kg、推估起點 start_weight。
 */
export function buildDailyPoints(
  window: EffectiveWindow,
  locf: Map<string, TargetSnapshot>,
  consumedMaps: ConsumedMaps,
  bodyLogsInQuery: BodyMetricMirrorRecord[],
): InsightsDailyPoint[] {
  const bodyByDate = new Map<string, BodyMetricMirrorRecord>()
  for (const log of bodyLogsInQuery) bodyByDate.set(log.recordDate, log)

  const startWeight = bodyLogsInQuery.length > 0 ? (bodyLogsInQuery[0]?.weight ?? null) : null
  const lastMeasuredWeight =
    bodyLogsInQuery.length > 0
      ? (bodyLogsInQuery[bodyLogsInQuery.length - 1]?.weight ?? null)
      : null

  const ctx: DayContext = {
    consumedMaps,
    bodyByDate,
    window,
    lastBodyDate: window.lastBodyDate,
    startWeight,
    lastMeasuredWeight,
  }

  const points: InsightsDailyPoint[] = []
  let cumBalanceVsMaintenance = 0
  let cumBalanceAfterLastBody = 0

  for (const day of iterCalendarDays(window.effectiveStart, window.effectiveEnd)) {
    const [point, nextCum, nextCumAfter] = computeDayPoint(
      day,
      locf.get(day),
      ctx,
      cumBalanceVsMaintenance,
      cumBalanceAfterLastBody,
    )
    cumBalanceVsMaintenance = nextCum
    cumBalanceAfterLastBody = nextCumAfter
    points.push(point)
  }

  return points
}

// ─── 摘要區塊（對齊 `_summarize_daily_series` 呼叫順序，第一組：meta/energy/weight/reference）───

/**
 * 對齊 `_build_meta`：組裝區間說明與資料品質旗標。
 * `diet_coverage_ratio` 後端用 Python 內建 `round(x, 4)`（banker's rounding），跟其他欄位一律
 * 用的 `decimal_round`（HALF_UP）不一致；這裡統一用 `roundHalfUp`，只有比例剛好卡在第 4 位小數
 * 整數 .5 邊界時才會跟後端答案差 1 個最小單位，機率極低，不特別做第二種捨入模式。
 */
export function buildMeta(
  params: { start_date: string; end_date: string },
  window: EffectiveWindow,
  consumedMaps: ConsumedMaps,
  goalType: BodyGoalType,
): InsightsMeta {
  const coverage =
    window.effectiveCalendarDays > 0
      ? roundHalfUp(consumedMaps.dietRecordedDays / window.effectiveCalendarDays, 4)
      : null

  return {
    query_start_date: params.start_date,
    query_end_date: params.end_date,
    effective_start_date: window.effectiveStart,
    effective_end_date: window.effectiveEnd,
    effective_calendar_days: window.effectiveCalendarDays,
    diet_recorded_days: consumedMaps.dietRecordedDays,
    diet_imputed_days: consumedMaps.dietImputedDays,
    diet_coverage_ratio: coverage,
    body_record_count: window.bodyLogsInQuery.length,
    last_body_record_date: window.lastBodyDate,
    days_after_last_body: window.daysAfterLastBody,
    avg_consumed_kcal: consumedMaps.avgConsumedKcal,
    can_compute_energy: window.canComputeEnergy,
    can_compare_weight: window.canCompareWeight,
    goal_type: goalType,
  }
}

/**
 * 對齊 `_summarize_energy_track`：單一軌道加總區間內的攝取、目標、熱量差。
 * includeImputed=false：只算 consumed_source=recorded 的日子（recorded 軌）。
 * includeImputed=true：含補值日（adjusted 軌，verdict 也用此軌平均）。
 */
export function summarizeEnergyTrack(
  daily: InsightsDailyPoint[],
  includeImputed: boolean,
): InsightsEnergyTrack | null {
  let totalConsumed = 0
  let totalTarget = 0
  let totalBalance = 0
  let totalMaintenance = 0
  let totalBalanceVsMaintenance = 0
  let daysIncluded = 0

  for (const point of daily) {
    if (point.balance_kcal === null || point.consumed_kcal === null || point.target_kcal === null)
      continue
    if (!includeImputed && point.consumed_source !== 'recorded') continue
    daysIncluded += 1
    totalConsumed += point.consumed_kcal
    totalTarget += point.target_kcal
    totalBalance += point.balance_kcal
    if (point.formula_tdee_kcal !== null) {
      totalMaintenance += point.formula_tdee_kcal
      totalBalanceVsMaintenance += point.consumed_kcal - point.formula_tdee_kcal
    }
  }

  if (daysIncluded === 0) return null

  return {
    days_included: daysIncluded,
    total_consumed_kcal: roundHalfUp(totalConsumed, 2),
    total_target_kcal: roundHalfUp(totalTarget, 2),
    total_balance_kcal: roundHalfUp(totalBalance, 2),
    avg_balance_per_day: roundHalfUp(totalBalance / daysIncluded, 2),
    total_maintenance_kcal: roundHalfUp(totalMaintenance, 2),
    total_balance_vs_maintenance_kcal: roundHalfUp(totalBalanceVsMaintenance, 2),
    avg_balance_vs_maintenance_per_day: roundHalfUp(totalBalanceVsMaintenance / daysIncluded, 2),
  }
}

/** 對齊 `_summarize_energy`：熱量平衡區間摘要（雙軌：recorded 與 adjusted） */
export function summarizeEnergy(daily: InsightsDailyPoint[]): InsightsEnergySummary {
  return {
    recorded: summarizeEnergyTrack(daily, false),
    adjusted: summarizeEnergyTrack(daily, true),
  }
}

/**
 * 對齊 `_summarize_weight`：體重摘要，實測變化 vs 錨定推估終點。需 canCompareWeight
 * （區間內 ≥2 筆體態），否則回傳 null。
 */
export function summarizeWeight(
  window: EffectiveWindow,
  daily: InsightsDailyPoint[],
  bodyLogsInQuery: BodyMetricMirrorRecord[],
): InsightsWeightSummary | null {
  if (!window.canCompareWeight || bodyLogsInQuery.length === 0) return null

  const first = bodyLogsInQuery[0]
  const last = bodyLogsInQuery[bodyLogsInQuery.length - 1]
  if (!first || !last) return null

  const lastMeasured = last.weight
  let projectedWeight: number | null = lastMeasured
  if (window.daysAfterLastBody > 0) {
    projectedWeight = hasUnknownExtensionIntake(daily, last.recordDate)
      ? null // 延伸區有攝取未知的日子：不輸出數值投影（對齊後端 L-072）
      : projectedWeightFromBalance(lastMeasured, sumBalanceAfterLastBody(daily, last.recordDate))
  }

  const measuredSpanDays = getInclusiveCalendarDaySpan(first.recordDate, last.recordDate) - 1
  const fullSpanDays = getInclusiveCalendarDaySpan(first.recordDate, window.effectiveEnd) - 1

  return {
    first_body_date: first.recordDate,
    last_body_date: last.recordDate,
    start_weight_kg: first.weight,
    last_measured_weight_kg: last.weight,
    measured_change_kg: roundHalfUp(last.weight - first.weight, 2),
    projected_weight_kg: projectedWeight,
    projected_change_kg:
      projectedWeight === null ? null : roundHalfUp(projectedWeight - first.weight, 2),
    measured_span_days: measuredSpanDays,
    full_span_days: fullSpanDays,
  }
}

/**
 * 對齊 `_summarize_reference`：由累積熱量差換算之理論體重變化，並與實測/推估體重對照。
 * estimatedChangeKg = totalBalanceVsMaintenanceKcal / 7700（全區間能量理論）；
 * deltaKg = projectedChangeKg - estimatedChangeKg（實測+延伸 vs 純熱量理論差距）。
 */
export function summarizeReference(
  energy: InsightsEnergySummary,
  weight: InsightsWeightSummary | null,
): InsightsReference {
  const projectedChange = weight ? weight.projected_change_kg : null

  function trackFromEnergy(track: InsightsEnergyTrack | null): InsightsReferenceTrack | null {
    if (track === null) return null
    const estimated = roundHalfUp(track.total_balance_vs_maintenance_kcal / KCAL_PER_KG_FAT, 2)
    const delta = projectedChange !== null ? roundHalfUp(projectedChange - estimated, 2) : null
    return { kcal_per_kg: KCAL_PER_KG_FAT, estimated_change_kg: estimated, delta_kg: delta }
  }

  return {
    recorded: trackFromEnergy(energy.recorded),
    adjusted: trackFromEnergy(energy.adjusted),
  }
}

// ─── TDEE 校正（對齊 `_build_tdee_calibration` 一組函式）───────────────────────────

interface MeasuredSpanTotals {
  totalConsumedKcal: number
  totalTargetKcal: number
  recordedDays: number
  offsetPerDay: number | null
}

/**
 * 對齊 `_summarize_measured_span`：加總早晨量測半開區間 [firstBodyDate, lastBodyDate) 的攝取、
 * LOCF 目標與 calorie_offset。末日飲食發生於最後一次早晨秤重之後，不納入造成 Δweight 的能量加總。
 * 半開區間內任一曆日缺 target_kcal 時直接回傳 null：缺值不是 0，當 0 加總會讓 formulaTdeePerDay
 * 失真，進而推出虛假的高信心校正結論。
 */
export function summarizeMeasuredSpan(
  daily: InsightsDailyPoint[],
  weight: InsightsWeightSummary,
): MeasuredSpanTotals | null {
  let totalConsumed = 0
  let totalTarget = 0
  let recordedDays = 0
  const offsetValues: number[] = []

  for (const point of daily) {
    if (point.target_date < weight.first_body_date || point.target_date >= weight.last_body_date)
      continue
    if (point.target_kcal === null) return null
    totalTarget += point.target_kcal
    if (point.formula_tdee_kcal !== null) {
      offsetValues.push(point.target_kcal - point.formula_tdee_kcal)
    }
    if (
      point.consumed_kcal !== null &&
      (point.consumed_source === 'recorded' || point.consumed_source === 'imputed')
    ) {
      totalConsumed += point.consumed_kcal
    }
    if (point.consumed_source === 'recorded' && point.consumed_kcal !== null) {
      recordedDays += 1
    }
  }

  if (recordedDays === 0) return null

  const offsetPerDay =
    offsetValues.length > 0
      ? roundHalfUp(offsetValues.reduce((sum, value) => sum + value, 0) / offsetValues.length, 2)
      : null

  return {
    totalConsumedKcal: totalConsumed,
    totalTargetKcal: totalTarget,
    recordedDays,
    offsetPerDay,
  }
}

/** 對齊 `_calibration_confidence`：依 recorded 天數與覆蓋率判定校正可信度 */
export function calibrationConfidence(
  recordedDays: number,
  measuredSpanDays: number,
): InsightsTdeeConfidence {
  if (measuredSpanDays <= 0) return 'low'
  const coverage = recordedDays / measuredSpanDays
  if (recordedDays >= 14 && coverage >= 0.8) return 'high'
  if (recordedDays >= 7 && coverage >= 0.5) return 'medium'
  return 'low'
}

/** 對齊 `_calibration_note_code` */
export function calibrationNoteCode(
  confidence: InsightsTdeeConfidence,
  tdeeDelta: number | null,
): string {
  if (confidence === 'low') return 'TDEE_CALIBRATION_LOW_CONFIDENCE'
  if (tdeeDelta === null) return 'TDEE_CALIBRATION_UNAVAILABLE'
  if (tdeeDelta > TDEE_CALIBRATION_DELTA_THRESHOLD) return 'TDEE_HIGHER_THAN_FORMULA'
  if (tdeeDelta < -TDEE_CALIBRATION_DELTA_THRESHOLD) return 'TDEE_LOWER_THAN_FORMULA'
  return 'TDEE_ALIGNED_WITH_FORMULA'
}

/** 對齊 `_build_tdee_calibration`：由實測體重變化與半開區間 adjusted 攝取反推個人化 TDEE */
export function buildTdeeCalibration(
  window: EffectiveWindow,
  weight: InsightsWeightSummary | null,
  daily: InsightsDailyPoint[],
  locf: Map<string, TargetSnapshot>,
): InsightsTdeeCalibration | null {
  if (!window.canCompareWeight || weight === null || weight.measured_span_days <= 0) return null

  const spanTotals = summarizeMeasuredSpan(daily, weight)
  if (spanTotals === null) return null

  const measuredSpanDays = weight.measured_span_days
  // 比較基準是不含熱量目標 offset 的「公式 TDEE」（對齊後端 S2）：目標日均 = 公式 TDEE + offset，
  // 直接拿目標日均比，有熱量目標的人即使公式準確也會被誤判為高於／低於公式。
  // 缺少 offset 資訊時無法還原，退回目標日均。
  const formulaTdeePerDay = roundHalfUp(
    spanTotals.totalTargetKcal / measuredSpanDays - (spanTotals.offsetPerDay ?? 0),
    2,
  )
  const actualExpenditure =
    spanTotals.totalConsumedKcal - weight.measured_change_kg * KCAL_PER_KG_FAT
  const actualTdeePerDay = roundHalfUp(actualExpenditure / measuredSpanDays, 2)
  const tdeeDelta = roundHalfUp(actualTdeePerDay - formulaTdeePerDay, 2)

  const confidence = calibrationConfidence(spanTotals.recordedDays, measuredSpanDays)
  const calibratedTargetKcal =
    spanTotals.offsetPerDay !== null
      ? roundHalfUp(actualTdeePerDay + spanTotals.offsetPerDay, 2)
      : null

  const lastSnap = locf.get(weight.last_body_date)
  const locfBmrKcal = lastSnap ? lastSnap.bmrKcal : null

  return {
    formula_tdee_per_day: formulaTdeePerDay,
    actual_tdee_per_day: actualTdeePerDay,
    tdee_delta_per_day: tdeeDelta,
    calibrated_target_kcal: calibratedTargetKcal,
    locf_bmr_kcal: locfBmrKcal,
    confidence,
    calibration_note_code: calibrationNoteCode(confidence, tdeeDelta),
  }
}

/** 對齊 `_apply_calibrated_target_to_daily`：將校正後建議目標寫入逐日資料（供圖表參考線） */
export function applyCalibratedTargetToDaily(
  daily: InsightsDailyPoint[],
  calibratedTargetKcal: number,
): InsightsDailyPoint[] {
  return daily.map((point) => ({ ...point, calibrated_target_kcal: calibratedTargetKcal }))
}

// ─── 目標體重進度與 ETA（對齊 `_build_goal_progress` 一組函式）─────────────────────

/** 對齊 `_remaining_kg`：離目標體重還差幾 kg（方向依 cut/bulk/maintain 定義） */
export function remainingKg(
  goalType: BodyGoalType,
  targetWeightKg: number,
  projectedWeightKg: number,
): number {
  if (goalType === 'cut') return roundHalfUp(projectedWeightKg - targetWeightKg, 2)
  if (goalType === 'bulk') return roundHalfUp(targetWeightKg - projectedWeightKg, 2)
  return roundHalfUp(Math.abs(projectedWeightKg - targetWeightKg), 2)
}

/** 對齊 `_goal_status`：是否已達目標體重（依推估終點體重判斷） */
export function goalStatus(
  goalType: BodyGoalType,
  targetWeightKg: number,
  projectedWeightKg: number,
): InsightsGoalStatus {
  if (goalType === 'cut' && projectedWeightKg <= targetWeightKg) return 'reached'
  if (goalType === 'bulk' && projectedWeightKg >= targetWeightKg) return 'reached'
  if (goalType === 'maintain' && Math.abs(projectedWeightKg - targetWeightKg) < 0.1)
    return 'reached'
  return 'in_progress'
}

/**
 * 對齊 `_effective_rate_toward_goal_kg_per_week`：週變化率是否朝向目標；是則回傳正值
 * （kg/週，取絕對量供 ETA 除法），否則 null。
 */
export function effectiveRateTowardGoalKgPerWeek(
  goalType: BodyGoalType,
  projectedWeightKg: number,
  targetWeightKg: number,
  rateKgPerWeek: number,
): number | null {
  let needLoss: boolean
  if (goalType === 'cut') {
    needLoss = true
  } else if (goalType === 'bulk') {
    needLoss = false
  } else if (projectedWeightKg > targetWeightKg) {
    needLoss = true
  } else if (projectedWeightKg < targetWeightKg) {
    needLoss = false
  } else {
    return null // MAINTAIN 且已於目標體重
  }

  const goingToward = needLoss ? rateKgPerWeek < 0 : rateKgPerWeek > 0
  return goingToward ? Math.abs(rateKgPerWeek) : null
}

/** 對齊 `_eta_duration_weeks`：以未四捨五入週數表示達標所需 duration；已達標或方向錯誤則 null */
export function etaDurationWeeks(
  goalType: BodyGoalType,
  remainingKgValue: number,
  rateKgPerWeek: number | null,
  status: InsightsGoalStatus,
  projectedWeightKg: number,
  targetWeightKg: number,
): number | null {
  if (status === 'reached') return null
  if (rateKgPerWeek === null || rateKgPerWeek === 0) return null
  if (remainingKgValue <= 0) return null
  const effectiveRate = effectiveRateTowardGoalKgPerWeek(
    goalType,
    projectedWeightKg,
    targetWeightKg,
    rateKgPerWeek,
  )
  if (effectiveRate === null) return null
  return remainingKgValue / effectiveRate
}

/** 對齊 `_display_eta_weeks`：將精確 duration 轉為 API 顯示用兩位小數週數 */
export function displayEtaWeeks(etaDurationWeeksValue: number | null): number | null {
  if (etaDurationWeeksValue === null) return null
  return roundHalfUp(etaDurationWeeksValue, 2)
}

/** 對齊 `_eta_date`：以精確 duration 向上取第一個可達標曆日（ROUND_CEILING → Math.ceil） */
export function etaDate(effectiveEnd: string, etaDurationWeeksValue: number | null): string | null {
  if (etaDurationWeeksValue === null) return null
  const calendarDays = Math.ceil(etaDurationWeeksValue * 7)
  return addDaysToYmd(effectiveEnd, calendarDays)
}

/** 對齊 `_build_eta`：兩軌（實測 vs 能量推估）ETA 週數與預估達標日期 */
export function buildEta(
  goalType: BodyGoalType,
  remainingKgValue: number,
  rateWeight: number | null,
  rateEnergy: number | null,
  status: InsightsGoalStatus,
  projectedWeightKg: number,
  targetWeightKg: number,
  effectiveEnd: string,
): [number | null, number | null, string | null, string | null] {
  const durationWeight = etaDurationWeeks(
    goalType,
    remainingKgValue,
    rateWeight,
    status,
    projectedWeightKg,
    targetWeightKg,
  )
  const durationEnergy = etaDurationWeeks(
    goalType,
    remainingKgValue,
    rateEnergy,
    status,
    projectedWeightKg,
    targetWeightKg,
  )
  return [
    displayEtaWeeks(durationWeight),
    displayEtaWeeks(durationEnergy),
    etaDate(effectiveEnd, durationWeight),
    etaDate(effectiveEnd, durationEnergy),
  ]
}

/** 對齊 `_build_progress_ratio`：目標達成進度比例（0~1）；僅 CUT/BULK 且方向正確時計算 */
export function buildProgressRatio(
  goalType: BodyGoalType,
  targetWeightKg: number,
  weight: InsightsWeightSummary,
  projectedWeightKg: number,
): number | null {
  if (goalType === 'cut' && weight.start_weight_kg > targetWeightKg) {
    const denom = weight.start_weight_kg - targetWeightKg
    return roundHalfUp((weight.start_weight_kg - projectedWeightKg) / denom, 4)
  }
  if (goalType === 'bulk' && weight.start_weight_kg < targetWeightKg) {
    const denom = targetWeightKg - weight.start_weight_kg
    return roundHalfUp((projectedWeightKg - weight.start_weight_kg) / denom, 4)
  }
  return null
}

/** 對齊 `_build_rates`：實測與能量推估兩軌的週變化率（kg/週），未四捨五入的原始值 */
export function buildRates(
  weight: InsightsWeightSummary,
  projectedChangeKg: number,
): [number | null, number | null] {
  const rateWeight =
    weight.measured_span_days > 0
      ? weight.measured_change_kg / (weight.measured_span_days / 7)
      : null
  const rateEnergy =
    weight.full_span_days > 0 ? projectedChangeKg / (weight.full_span_days / 7) : null
  return [rateWeight, rateEnergy]
}

/** 對齊 `_clamp_projected_toward_target`：推估延伸點不得穿越目標體重 */
export function clampProjectedTowardTarget(
  goalType: BodyGoalType,
  targetWeightKg: number,
  projectedKg: number,
): number {
  if (goalType === 'cut') return Math.max(projectedKg, targetWeightKg)
  if (goalType === 'bulk') return Math.min(projectedKg, targetWeightKg)
  return projectedKg
}

/** 對齊 `_goal_projection_end_date`：延伸推估的曆日上限：ETA 與 180 日 cap 中取最早且晚於 effectiveEnd 者 */
export function goalProjectionEndDate(
  effectiveEnd: string,
  etaDateFromWeight: string | null,
  etaDateFromEnergy: string | null,
): string | null {
  const capEnd = addDaysToYmd(effectiveEnd, GOAL_PROJECTION_MAX_CALENDAR_DAYS)
  const candidates = [capEnd]
  if (etaDateFromWeight !== null) candidates.push(etaDateFromWeight)
  if (etaDateFromEnergy !== null) candidates.push(etaDateFromEnergy)
  const endDate = candidates.reduce((min, candidate) => (candidate < min ? candidate : min))
  if (endDate <= effectiveEnd) return null
  return endDate
}

/**
 * 對齊 `_build_goal_projection_extension`：effective_end 之後依熱量推估週變化率線性延伸。
 * 注意：外插公式用的是原始（帶正負號的）`rateEnergyKgPerWeek`，`effectiveRate`（絕對值＋方向判斷）
 * 只用來當「有沒有朝目標前進」的門檻檢查，不是拿來算外插斜率——跟後端行為一致。
 */
export function buildGoalProjectionExtension(
  goalType: BodyGoalType,
  targetWeightKg: number,
  status: InsightsGoalStatus,
  rateEnergyKgPerWeek: number | null,
  projectedWeightKg: number,
  window: EffectiveWindow,
  etaDateFromWeight: string | null,
  etaDateFromEnergy: string | null,
): InsightsGoalProjectionPoint[] {
  if (status === 'reached') return []
  if (rateEnergyKgPerWeek === null || rateEnergyKgPerWeek === 0) return []
  const effectiveRate = effectiveRateTowardGoalKgPerWeek(
    goalType,
    projectedWeightKg,
    targetWeightKg,
    rateEnergyKgPerWeek,
  )
  if (effectiveRate === null) return []

  const endDate = goalProjectionEndDate(window.effectiveEnd, etaDateFromWeight, etaDateFromEnergy)
  if (endDate === null) return []

  const points: InsightsGoalProjectionPoint[] = []
  let day = addDaysToYmd(window.effectiveEnd, 1)
  let daysOffset = 1
  while (day <= endDate) {
    const raw = roundHalfUp(projectedWeightKg + (rateEnergyKgPerWeek * daysOffset) / 7, 2)
    const clamped = roundHalfUp(clampProjectedTowardTarget(goalType, targetWeightKg, raw), 2)
    points.push({ target_date: day, projected_weight_kg: clamped })
    if (goalType === 'cut' && clamped <= targetWeightKg) break
    if (goalType === 'bulk' && clamped >= targetWeightKg) break
    if (goalType === 'maintain' && clamped === targetWeightKg) break
    day = addDaysToYmd(day, 1)
    daysOffset += 1
  }
  return points
}

/**
 * 對齊 `_build_goal_progress`：目標體重進度、週變化率、預估達標週數／日期。
 * 前提：profile 有 targetWeightKg 且 weight 摘要可算。延伸區攝取未知、體重無投影時回傳 null（L-072）。
 */
export function buildGoalProgress(
  goalType: BodyGoalType,
  targetWeightKg: number,
  weight: InsightsWeightSummary,
  window: EffectiveWindow,
): InsightsGoalProgress | null {
  const projectedWeightKg = weight.projected_weight_kg
  const projectedChangeKg = weight.projected_change_kg
  if (projectedWeightKg === null || projectedChangeKg === null) return null
  const remaining = remainingKg(goalType, targetWeightKg, projectedWeightKg)
  const status = goalStatus(goalType, targetWeightKg, projectedWeightKg)
  const progressRatio = buildProgressRatio(goalType, targetWeightKg, weight, projectedWeightKg)
  const [rateWeight, rateEnergy] = buildRates(weight, projectedChangeKg)

  const [etaWeeksWeight, etaWeeksEnergy, etaDateFromWeight, etaDateFromEnergy] = buildEta(
    goalType,
    remaining,
    rateWeight,
    rateEnergy,
    status,
    projectedWeightKg,
    targetWeightKg,
    window.effectiveEnd,
  )
  const projectionExtension = buildGoalProjectionExtension(
    goalType,
    targetWeightKg,
    status,
    rateEnergy,
    projectedWeightKg,
    window,
    etaDateFromWeight,
    etaDateFromEnergy,
  )

  return {
    goal_status: status,
    target_weight_kg: targetWeightKg,
    start_weight_kg: weight.start_weight_kg,
    last_measured_weight_kg: weight.last_measured_weight_kg,
    projected_weight_kg: projectedWeightKg,
    remaining_kg: remaining,
    progress_ratio: progressRatio,
    rate_from_weight_kg_per_week: rateWeight !== null ? roundHalfUp(rateWeight, 4) : null,
    rate_from_energy_kg_per_week: rateEnergy !== null ? roundHalfUp(rateEnergy, 4) : null,
    eta_weeks_from_weight: etaWeeksWeight,
    eta_weeks_from_energy: etaWeeksEnergy,
    eta_date_from_weight: etaDateFromWeight,
    eta_date_from_energy: etaDateFromEnergy,
    projection_extension: projectionExtension,
  }
}

// ─── 區間總評（對齊 `_build_verdict` 一組函式）───────────────────────────────────

/** 對齊 `_verdict_for_goal`：依飲食目標與區間平均熱量差（adjusted 軌）判定 on_track/off_track/mixed */
export function verdictForGoal(goalType: BodyGoalType, avgBalance: number): InsightsVerdict {
  if (goalType === 'cut') {
    if (avgBalance <= 0) return { status: 'on_track', code: 'CUT_DEFICIT_OK' }
    if (avgBalance > 50) return { status: 'off_track', code: 'CUT_SURPLUS' }
    return { status: 'mixed', code: 'CUT_NEAR_MAINTENANCE' }
  }
  if (goalType === 'bulk') {
    if (avgBalance >= 0) return { status: 'on_track', code: 'BULK_SURPLUS_OK' }
    if (avgBalance < -50) return { status: 'off_track', code: 'BULK_DEFICIT' }
    return { status: 'mixed', code: 'BULK_NEAR_MAINTENANCE' }
  }
  if (Math.abs(avgBalance) <= 100) return { status: 'on_track', code: 'MAINTAIN_BALANCED' }
  return { status: 'mixed', code: 'MAINTAIN_DRIFT' }
}

/** 對齊 `_apply_tdee_verdict_code`：在既有 goal verdict 上疊加 TDEE 校正 code（僅改 code、不動 status） */
export function applyTdeeVerdictCode(
  verdict: InsightsVerdict,
  tdeeCalibration: InsightsTdeeCalibration | null,
): InsightsVerdict {
  if (verdict.status === 'insufficient_data') return verdict
  if (tdeeCalibration === null || tdeeCalibration.confidence === 'low') return verdict
  const delta = tdeeCalibration.tdee_delta_per_day
  if (delta === null) return verdict
  if (delta > TDEE_CALIBRATION_DELTA_THRESHOLD) {
    return { status: verdict.status, code: 'TDEE_HIGHER_THAN_FORMULA' }
  }
  if (delta < -TDEE_CALIBRATION_DELTA_THRESHOLD) {
    return { status: verdict.status, code: 'TDEE_LOWER_THAN_FORMULA' }
  }
  return verdict
}

/** 對齊 `_build_verdict`：組裝區間總評；資料不足時回傳 INSUFFICIENT_* code */
export function buildVerdict(
  meta: InsightsMeta,
  energy: InsightsEnergySummary | null,
  goalType: BodyGoalType,
  tdeeCalibration: InsightsTdeeCalibration | null = null,
): InsightsVerdict {
  if (meta.body_record_count === 0) {
    return { status: 'insufficient_data', code: 'INSUFFICIENT_BODY_METRIC' }
  }
  if (!meta.can_compute_energy || energy === null || energy.adjusted === null) {
    return { status: 'insufficient_data', code: 'INSUFFICIENT_ENERGY' }
  }
  const verdict = verdictForGoal(goalType, energy.adjusted.avg_balance_per_day)
  return applyTdeeVerdictCode(verdict, tdeeCalibration)
}

// ─── 入口（對齊 `execute` → `_load_daily_series` → `_summarize_daily_series`）────────

/** 對齊 profile 讀取需要的最小欄位（來自 `readProfileSnapshot` 的本機快照） */
export interface InsightsProfileSnapshot {
  goalType: BodyGoalType | null
  targetWeightKg: number | null
}

function sortBodyLogsAsc(records: BodyMetricMirrorRecord[]): BodyMetricMirrorRecord[] {
  return [...records].sort((a, b) => a.recordDate.localeCompare(b.recordDate))
}

/**
 * 對齊 `execute`：串起 `_load_daily_series`（讀體態/飲食、LOCF、逐日資料）與
 * `_summarize_daily_series`（energy/weight/reference/goal_progress/tdee_calibration/verdict）兩階段。
 * `bodyMetricRecords`／`dietLogRecords` 是本機鏡像的全部紀錄（不需要預先篩選區間，這裡自己處理），
 * 對齊後端分別用 `list_logs_in_range_asc`（區間內）與 `list_logs_up_to_asc`（迄日以前全部）兩包體態。
 */
export function computeEnergyBalanceInsights(
  bodyMetricRecords: BodyMetricMirrorRecord[],
  dietLogRecords: DietLogMirrorRecord[],
  profile: InsightsProfileSnapshot | null,
  startDate: string,
  endDate: string,
): EnergyBalanceInsightsResponse {
  const goalType: BodyGoalType = profile?.goalType ?? 'maintain'

  // 待同步刪除的體態紀錄使用者已經刪掉，不參與計算
  const sortedBodyLogs = sortBodyLogsAsc(
    bodyMetricRecords.filter((record) => record.syncStatus !== 'pending_delete'),
  )
  const bodyLogsInQuery = sortedBodyLogs.filter(
    (r) => r.recordDate >= startDate && r.recordDate <= endDate,
  )
  const bodyLogsUpToEnd = sortedBodyLogs.filter((r) => r.recordDate <= endDate)

  let window = resolveEffectiveWindow(startDate, endDate, bodyLogsInQuery)

  const dietDailyRows = buildDailyRows(dietLogRecords)
  const effectiveDays = iterCalendarDays(window.effectiveStart, window.effectiveEnd)
  const locf = buildLocfSeries(bodyLogsUpToEnd, effectiveDays)
  window = applyCanComputeEnergy(window, effectiveDays, locf)

  const consumedMaps = buildConsumedMaps(dietDailyRows, window)
  let daily = buildDailyPoints(window, locf, consumedMaps, window.bodyLogsInQuery)
  const dietImputedDays = daily.filter((point) => point.consumed_source === 'imputed').length
  const finalConsumedMaps: ConsumedMaps = { ...consumedMaps, dietImputedDays }

  const energy = window.canComputeEnergy ? summarizeEnergy(daily) : null
  const weight = summarizeWeight(window, daily, window.bodyLogsInQuery)
  const reference = energy ? summarizeReference(energy, weight) : null
  const goalProgress =
    profile && profile.targetWeightKg !== null && weight
      ? buildGoalProgress(goalType, profile.targetWeightKg, weight, window)
      : null

  const tdeeCalibration = buildTdeeCalibration(window, weight, daily, locf)
  if (
    tdeeCalibration !== null &&
    tdeeCalibration.confidence !== 'low' &&
    tdeeCalibration.calibrated_target_kcal !== null
  ) {
    daily = applyCalibratedTargetToDaily(daily, tdeeCalibration.calibrated_target_kcal)
  }

  const meta = buildMeta(
    { start_date: startDate, end_date: endDate },
    window,
    finalConsumedMaps,
    goalType,
  )
  const verdict = buildVerdict(meta, energy, goalType, tdeeCalibration)

  return {
    meta,
    weight,
    energy,
    reference,
    goal_progress: goalProgress,
    tdee_calibration: tdeeCalibration,
    verdict,
    daily,
  }
}
