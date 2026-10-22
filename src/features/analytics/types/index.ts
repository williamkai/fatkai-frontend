import type { components } from '@/core/types/generated/openapi'
import type { BodyGoalType } from '@/features/body-metric/types'

export interface AnalyticsExerciseOption {
  id: number
  name: string
  part: string | null
  exercise_type: string | null
}

export interface AnalyticsWorkoutFilterMetadataParams {
  start_date: string
  end_date: string
}

export interface AnalyticsWorkoutFilterMetadataResponse {
  session_titles: string[]
  exercise_parts: string[]
  exercises: AnalyticsExerciseOption[]
}

export interface AnalyticsWorkoutAggregationParams {
  start_date: string
  end_date: string
  session_titles?: string[]
  exercise_parts?: string[]
  exercise_ids?: number[]
  min_weight_thresholds?: Record<number, number>
}

export type ExerciseThresholdMap = Record<number, number | null>

export interface AnalyticsWorkoutSetDetail {
  set_id: number
  session_id: number
  session_start_time: string
  set_order: number
  weight: number
  reps: number
  rpe: number | null
  display_text: string
}

export interface AnalyticsDailyExerciseRecord {
  record_date: string
  max_weight: number
  total_volume: number
  avg_weight: number
  total_sets: number
  sets: AnalyticsWorkoutSetDetail[]
}

export interface AnalyticsExerciseProgressSummary {
  exercise_id: number
  exercise_name: string
  daily_records: AnalyticsDailyExerciseRecord[]
}

export interface AnalyticsPartProgressSummary {
  part_name: string | null
  exercises: AnalyticsExerciseProgressSummary[]
}

export interface AnalyticsWorkoutDashboardResponse {
  start_date: string
  end_date: string
  parts_progress: AnalyticsPartProgressSummary[]
}

export interface AnalyticsExerciseTrendGroup {
  partName: string
  exerciseId: number
  exerciseName: string
  records: AnalyticsDailyExerciseRecord[]
}

export interface ExerciseTrendChartSeries {
  name: string
  data: Array<number | null>
}

export interface ExerciseTrendChartModel {
  partName: string
  exerciseId: number
  exerciseName: string
  categories: string[]
  series: ExerciseTrendChartSeries[]
}

export type TrendMetricMode = 'weight' | 'volume' | 'both'

export type WorkoutDetailViewMode = 'table' | 'chart'

export interface SummaryPivotMetricRow {
  metricLabel: string
  values: Array<number | null>
}

export interface SummaryPivotExercise {
  exerciseId: number
  exerciseName: string
  dates: string[]
  rows: SummaryPivotMetricRow[]
  /** 與 dates 同序；與 API daily_records 同型，含各組 sets */
  dailyRecords: AnalyticsDailyExerciseRecord[]
}

export interface SummaryPartGroup {
  partName: string
  exercises: SummaryPivotExercise[]
}

export type AnalyticsDataTab = 'workout' | 'diet' | 'insights' | 'weightTrend'

// ─── 飲食分析 ─────────────────────────────────────────────────────────────────

export interface DietAnalyticsParams {
  start_date: string
  end_date: string
}

export interface DietAnalyticsDailyRow {
  target_date: string
  total_calories: number
  total_protein: number
  total_fat: number
  total_carbohydrates: number
  total_sodium: number
}

export interface DietAnalyticsRangeMeta {
  start_date: string
  end_date: string
  calendar_day_count: number
  logged_day_count: number
  log_coverage_ratio: number | null
}

export interface DietAnalyticsStats {
  avg_calories_per_logged_day: number | null
  avg_protein_per_logged_day: number | null
  avg_fat_per_logged_day: number | null
  avg_carbohydrates_per_logged_day: number | null
  avg_sodium_per_logged_day: number | null
}

export interface DietAnalyticsMonthBucket {
  year: number
  month: number
  calendar_day_count: number
  logged_day_count: number
  log_coverage_ratio: number | null
  avg_calories_per_logged_day: number | null
  avg_protein_per_logged_day: number | null
  avg_fat_per_logged_day: number | null
  avg_carbohydrates_per_logged_day: number | null
  avg_sodium_per_logged_day: number | null
}

export interface DietAnalyticsResponse {
  meta: DietAnalyticsRangeMeta
  daily: DietAnalyticsDailyRow[]
  stats: DietAnalyticsStats
  by_month: DietAnalyticsMonthBucket[]
}

export type DietChartMode = 'calories' | 'macros'

/** 各月長條圖切換（與每日趨勢獨立） */
export type DietMonthChartMode = DietChartMode

// ─── 綜合分析（熱量平衡 / 體重推估）────────────────────────────────────────────

import type { InsightsVerdictCode } from '../constants/insightsVerdict'

export type { InsightsVerdictCode }

export type ConsumedSource = 'recorded' | 'imputed'

export type InsightsGoalStatus = 'in_progress' | 'reached'

export type InsightsVerdictStatus = 'on_track' | 'mixed' | 'off_track' | 'insufficient_data'

export interface EnergyBalanceInsightsParams {
  start_date: string
  end_date: string
}

export interface InsightsMeta {
  query_start_date: string
  query_end_date: string
  effective_start_date: string
  effective_end_date: string
  effective_calendar_days: number
  diet_recorded_days: number
  diet_imputed_days: number
  diet_coverage_ratio: number | null
  body_record_count: number
  last_body_record_date: string | null
  days_after_last_body: number
  avg_consumed_kcal: number | null
  can_compute_energy: boolean
  can_compare_weight: boolean
  goal_type: BodyGoalType
}

export interface InsightsWeightSummary {
  first_body_date: string
  last_body_date: string
  start_weight_kg: number
  last_measured_weight_kg: number
  measured_change_kg: number
  /** 延伸區有任何一天沒有可用攝取（無實記也無法補值）時為 null：未知攝取不可當成「體重不變」 */
  projected_weight_kg: number | null
  projected_change_kg: number | null
  measured_span_days: number
  full_span_days: number
}

export interface InsightsEnergyTrack {
  days_included: number
  total_consumed_kcal: number
  total_target_kcal: number
  total_balance_kcal: number
  avg_balance_per_day: number
  total_maintenance_kcal: number
  total_balance_vs_maintenance_kcal: number
  avg_balance_vs_maintenance_per_day: number
}

export interface InsightsEnergySummary {
  recorded: InsightsEnergyTrack | null
  adjusted: InsightsEnergyTrack | null
}

export interface InsightsReferenceTrack {
  kcal_per_kg: number
  estimated_change_kg: number
  delta_kg: number | null
}

export interface InsightsReference {
  recorded: InsightsReferenceTrack | null
  adjusted: InsightsReferenceTrack | null
}

export interface InsightsVerdict {
  status: InsightsVerdictStatus
  code: InsightsVerdictCode
}

export interface InsightsDailyPoint {
  target_date: string
  consumed_kcal: number | null
  consumed_source: ConsumedSource | null
  target_kcal: number | null
  target_body_record_date: string | null
  is_after_last_body: boolean
  balance_kcal: number | null
  weight_kg: number | null
  projected_weight_kg: number | null
  formula_tdee_kcal: number | null
  bmr_kcal: number | null
  calibrated_target_kcal: number | null
}

export type InsightsTdeeConfidence = 'high' | 'medium' | 'low'

export interface InsightsTdeeCalibration {
  formula_tdee_per_day: number
  actual_tdee_per_day: number | null
  tdee_delta_per_day: number | null
  calibrated_target_kcal: number | null
  locf_bmr_kcal: number | null
  confidence: InsightsTdeeConfidence
  calibration_note_code: string
}

export interface InsightsGoalProjectionPoint {
  target_date: string
  projected_weight_kg: number
}

export interface InsightsGoalProgress {
  goal_status: InsightsGoalStatus
  target_weight_kg: number
  start_weight_kg: number
  last_measured_weight_kg: number
  projected_weight_kg: number
  remaining_kg: number
  progress_ratio: number | null
  rate_from_weight_kg_per_week: number | null
  rate_from_energy_kg_per_week: number | null
  eta_weeks_from_weight: number | null
  eta_weeks_from_energy: number | null
  eta_date_from_weight: string | null
  eta_date_from_energy: string | null
  projection_extension?: InsightsGoalProjectionPoint[]
}

export interface EnergyBalanceInsightsResponse {
  meta: InsightsMeta
  weight: InsightsWeightSummary | null
  energy: InsightsEnergySummary | null
  reference: InsightsReference | null
  goal_progress: InsightsGoalProgress | null
  tdee_calibration: InsightsTdeeCalibration | null
  verdict: InsightsVerdict
  daily: InsightsDailyPoint[]
}

// ─── 體重趨勢（GET /v1/body-metrics/trend）────────────────────────────────────

/** 回應型別由後端 OpenAPI 自動產生（`npm run gen:api-types`），後端欄位異動時型別檢查會直接報錯 */
type Schemas = components['schemas']

export interface WeightTrendParams {
  start_date: string
  end_date: string
}

export type WeightTrendDayFlag = Schemas['WeightDayFlag']
export type WeightTrendRateClass = Schemas['WeightRateClass']
export type WeightTrendGoalReason = Schemas['GoalEtaReason']
export type WeightTrendDaily = Schemas['WeightTrendDaily']
export type WeightTrendWeekly = Schemas['WeightTrendWeekly']
export type WeightTrendCurrent = Schemas['WeightTrendCurrent']
export type WeightTrendGoal = Schemas['WeightTrendGoal']
export type WeightTrendResponse = Schemas['WeightTrendResponse']
