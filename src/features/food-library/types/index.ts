export type FoodScope = 'all' | 'mine' | 'smart' | 'public' | 'unused_public'

export interface FoodItem {
  id: number
  /** 每筆食物的穩定身分，不管線上線下建立都保證有（見 SyncUUIDMixin），本地目錄快取拿它當主鍵 */
  client_uuid: string
  display_title: string
  name: string
  brand: string | null
  description: string | null
  image_url?: string | null

  serving_amount: number
  serving_unit: string
  total_servings: number

  calories: number
  protein: number
  fat: number
  carbohydrates: number
  saturated_fat: number | null
  trans_fat: number | null
  sugar: number | null
  fiber: number | null
  sodium: number | null

  is_public: boolean
  creator_id: number | null
  parent_id: number | null
  /** 供 Pull sync 判斷「有沒有更新」的游標欄位 */
  updated_at: string
}

/** `GET /v1/food-items/sync` 專用：多帶 deleted_at，非 null 代表這筆已被刪除 */
export interface FoodSyncItem extends FoodItem {
  deleted_at: string | null
}

export interface FoodSyncParams {
  /** 上次同步游標（ISO 時間字串）；省略代表本機尚無目錄快取，取全部歷史 */
  since?: string
  /** keyset 游標：與 since 併用，取 (updated_at, id) 大於此組合的資料（忽略 page） */
  after_id?: number
  page?: number
  per_page?: number
}

export interface CreateFoodData {
  name: string
  brand?: string
  description?: string

  serving_amount?: number
  serving_unit?: string
  total_servings?: number

  calories: number
  protein: number
  fat: number
  carbohydrates: number

  /** null = 未知；0 = 確定為零 */
  saturated_fat?: number | null
  trans_fat?: number | null
  sugar?: number | null
  fiber?: number | null
  sodium?: number | null

  /** 穩定的建立識別碼；線上建立與離線 push 重試沿用同一 UUID，供後端冪等處理 */
  client_uuid?: string
}

export interface UpdateFoodData {
  name?: string
  brand?: string
  description?: string

  serving_amount?: number
  serving_unit?: string
  total_servings?: number

  calories?: number
  protein?: number
  fat?: number
  carbohydrates?: number

  /** null = 未知；0 = 確定為零 */
  saturated_fat?: number | null
  trans_fat?: number | null
  sugar?: number | null
  fiber?: number | null
  sodium?: number | null
}

export interface FoodImageUploadResult {
  id: number
  url: string
  filename: string | null
}

export interface FoodQueryParams {
  keyword?: string
  page?: number
  per_page?: number
  scope?: FoodScope
  sort_by?: 'updated_at' | 'created_at' | 'calories' | 'protein' | 'fat' | 'carbohydrates'
  order?: 'asc' | 'desc'
  mine_first?: boolean
}
