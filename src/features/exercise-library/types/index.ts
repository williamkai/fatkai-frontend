export type ExerciseScope = 'all' | 'mine' | 'smart'

export interface ExerciseItem {
  id: number
  name: string
  part: string | null
  exercise_type: string | null
  description: string | null
  image_url?: string | null

  is_public: boolean
  creator_id: number | null
  parent_id: number | null
}

export interface CreateExerciseData {
  name: string
  part?: string
  exercise_type?: string
  description?: string
}

export interface UpdateExerciseData {
  name?: string
  part?: string
  exercise_type?: string
  description?: string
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
}
