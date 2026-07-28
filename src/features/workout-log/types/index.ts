export type ViewMode = 'week' | 'month' | 'custom'

export interface WorkoutSetItem {
  id: number
  session_id: number
  exercise_id: number
  set_order: number | null
  weight: number
  reps: number
  rpe: number | null
  rest_seconds: number | null
  exercise_name: string | null
  exercise_part: string | null
}

export interface WorkoutLogItem {
  id: number
  user_id: number
  title: string | null
  note: string | null
  start_time: string
  end_time: string | null
  total_volume: number | null
  duration_minutes: number | null
  sets: WorkoutSetItem[]
}

export interface PaginationMeta {
  total: number
  pages: number
  per_page: number
  current_page: number
}

export interface WorkoutLogListPayload {
  items: WorkoutLogItem[]
  pagination: PaginationMeta
}

export interface CreateWorkoutSetData {
  exercise_id: number
  weight?: number
  reps: number
  rpe?: number | null
  rest_seconds?: number | null
}

export interface CreateWorkoutLogData {
  title?: string | null
  note?: string | null
  start_time: string
  end_time?: string | null
  /** 訓練組數（最多 100 組，對齊後端 WORKOUT_SETS_MAX_PER_SESSION） */
  sets?: CreateWorkoutSetData[]
}

export interface UpdateWorkoutLogData {
  title?: string | null
  note?: string | null
  start_time?: string | null
  end_time?: string | null
  /** 全量替換組數時最多 100 組（對齊後端 WORKOUT_SETS_MAX_PER_SESSION） */
  sets?: CreateWorkoutSetData[] | null
}

export interface WorkoutLogQueryParams {
  keyword?: string | null
  start_date?: string | null
  end_date?: string | null
  page?: number
  per_page?: number
}

export interface SessionExerciseItem {
  exercise_id: number
  name: string | null
  part: string
  sets: SessionSet[]
}

export interface SessionSet extends CreateWorkoutSetData {
  _tempId: number
  /** 僅用於既有紀錄載入時回顯／排序；後端寫入 schema 不接受此欄位 */
  set_order?: number | null
}

export interface WorkoutFilterMetadataParams {
  start_date: string // 後端為必填，建議移除 ?
  end_date: string
}

export interface ExerciseOption {
  id: number
  name: string
  part: string | null
  exercise_type: string | null
}

export interface WorkoutFilterMetadataResponse {
  session_titles: string[]
  exercise_parts: string[]
  exercises: ExerciseOption[]
}

// --- 請求參數 ---

export interface WorkoutAggregationParams {
  start_date: string
  end_date: string
  session_titles?: string[]
  exercise_parts?: string[]
  exercise_ids?: number[]
  /** 格式: { exercise_id: min_weight } */
  min_weight_thresholds?: Record<number, number>
}

// --- 回應資料結構 (由內到外) ---

export interface WorkoutSetDetail {
  set_id: number
  session_id: number
  session_start_time: string
  set_order: number
  weight: number
  reps: number
  rpe: number | null
  display_text: string
}

export interface DailyExerciseRecord {
  record_date: string
  max_weight: number
  total_volume: number
  avg_weight: number
  total_sets: number
  sets: WorkoutSetDetail[]
}

export interface ExerciseProgressSummary {
  exercise_id: number
  exercise_name: string
  daily_records: DailyExerciseRecord[]
}

export interface PartProgressSummary {
  part_name: string | null
  exercises: ExerciseProgressSummary[]
}

export interface WorkoutDashboardResponse {
  start_date: string
  end_date: string
  parts_progress: PartProgressSummary[]
}
