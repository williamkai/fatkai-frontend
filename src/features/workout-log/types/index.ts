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
  /** 動作代表圖片網址；離線鏡像轉出的 WorkoutLogItem 目前不帶此欄位，一律為 undefined */
  exercise_image_url?: string | null
}

export interface WorkoutLogItem {
  id: number
  /** 每個訓練場次的穩定身分，不管線上線下建立都保證有（見 SyncUUIDMixin），本地鏡像拿它當主鍵 */
  client_uuid: string
  user_id: number
  title: string | null
  note: string | null
  start_time: string
  end_time: string | null
  total_volume: number | null
  duration_minutes: number | null
  sets: WorkoutSetItem[]
  /** 供 Pull sync 判斷「有沒有更新」的游標欄位 */
  updated_at: string
}

/** `GET /v1/workout-logs/sync` 專用：多帶 deleted_at，非 null 代表這筆已被刪除 */
export interface WorkoutLogSyncItem extends WorkoutLogItem {
  deleted_at: string | null
}

export interface WorkoutLogSyncParams {
  /** 上次同步游標（ISO 時間字串）；省略代表本機尚無本地鏡像，取全部歷史 */
  since?: string
  page?: number
  per_page?: number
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
  /** 僅離線 push queue 送出時提供；線上路徑不送此欄位 */
  client_uuid?: string
}

export interface CreateWorkoutLogData {
  title?: string | null
  note?: string | null
  start_time: string
  end_time?: string | null
  /** 訓練組數（最多 100 組，對齊後端 WORKOUT_SETS_MAX_PER_SESSION） */
  sets?: CreateWorkoutSetData[]
  /** 僅離線 push queue 送出時提供，供後端做 client_uuid 冪等建立；線上路徑不送此欄位 */
  client_uuid?: string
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
  /** 新增動作時來自 ExerciseItem；歷史紀錄載入／匯入時優先用 WorkoutSetItem.exercise_image_url
   *  （需後端已升級），沒有的話（離線鏡像來源、或後端未升級）退回本地動作目錄快取 join，見
   *  useWorkoutSession.ts 的 fetchLocalImageUrlMap；兩者都查無資料時為 null */
  image_url?: string | null
  sets: SessionSet[]
}

export interface SessionSet extends CreateWorkoutSetData {
  _tempId: number
  /** 僅用於既有紀錄載入時回顯／排序；後端寫入 schema 不接受此欄位 */
  set_order?: number | null
}
