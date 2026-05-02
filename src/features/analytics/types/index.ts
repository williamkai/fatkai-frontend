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

export interface SummaryPivotMetricRow {
  metricLabel: string
  values: Array<number | null>
}

export interface SummaryPivotExercise {
  exerciseId: number
  exerciseName: string
  dates: string[]
  rows: SummaryPivotMetricRow[]
}

export interface SummaryPartGroup {
  partName: string
  exercises: SummaryPivotExercise[]
}

export interface SummaryExerciseButtonItem {
  key: string
  label: string
  partName: string
  exercise: SummaryPivotExercise
}

export type AnalyticsDataTab = 'workout' | 'diet' | 'body'
