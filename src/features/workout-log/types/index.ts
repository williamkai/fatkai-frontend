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
  /** 前端 session 內穩定識別碼，供 v-for :key 使用；與陣列 index 無關，移除項目時不會位移 */
  _tempId: number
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
