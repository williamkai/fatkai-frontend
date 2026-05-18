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

export type AnalyticsDataTab = 'workout' | 'diet' | 'body'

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
