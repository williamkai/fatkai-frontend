export type ExerciseScope = 'all' | 'mine' | 'smart' | 'public' | 'unused_public'

export interface ExerciseItem {
  id: number
  /** 每個動作的穩定身分，不管線上線下建立都保證有（見 SyncUUIDMixin），本地目錄快取拿它當主鍵 */
  client_uuid: string
  name: string
  part: string | null
  exercise_type: string | null
  description: string | null
  image_url?: string | null

  is_public: boolean
  creator_id: number | null
  parent_id: number | null
  /** 供 Pull sync 判斷「有沒有更新」的游標欄位 */
  updated_at: string
}

/** `GET /v1/exercises/sync` 專用：多帶 deleted_at，非 null 代表這筆已被刪除 */
export interface ExerciseSyncItem extends ExerciseItem {
  deleted_at: string | null
}

export interface ExerciseSyncParams {
  /** 上次同步游標（ISO 時間字串）；省略代表本機尚無目錄快取，取全部歷史 */
  since?: string
  /** keyset 游標：與 since 併用，取 (updated_at, id) 大於此組合的資料（忽略 page） */
  after_id?: number
  page?: number
  per_page?: number
}

export interface CreateExerciseData {
  name: string
  part?: string
  exercise_type?: string
  description?: string
  /** 穩定的建立識別碼；線上建立與離線 push 重試沿用同一 UUID，供後端冪等處理 */
  client_uuid?: string
}

export interface UpdateExerciseData {
  name?: string
  part?: string
  exercise_type?: string
  description?: string
}

export interface ExerciseImageUploadResult {
  id: number
  url: string
  filename: string | null
}

export interface ExerciseQueryParams {
  /**
   * 後端 `ExerciseSearchParams.keyword` 為單一欄位，同時對 `name`／`part`／`exercise_type`
   * 做 `ilike` OR 比對（無獨立的 `part` 過濾參數）。因此 UI 上的「部位快篩」與自由文字搜尋
   * 目前必須共用這個欄位——這是後端 API contract 的限制，不是前端疏漏。
   * 若未來後端新增獨立的 part 參數，才需要在這裡拆成兩個欄位。
   */
  keyword?: string
  page?: number
  per_page?: number
  scope?: ExerciseScope
  sort_by?: 'updated_at' | 'created_at' | 'name' | 'part' | 'exercise_type'
  order?: 'asc' | 'desc'
  mine_first?: boolean
}
