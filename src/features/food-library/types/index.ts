export type FoodScope = 'all' | 'mine' | 'smart' | 'public' | 'unused_public'

/** 食物內嵌的廠商摘要（名稱已內嵌，顯示不必再查廠商表） */
export interface FoodVendorBrief {
  id: number
  name: string
}

/** `GET /v1/food-vendors/`：啟用中的廠商（選單與篩選用） */
export interface FoodVendor {
  id: number
  code: string
  name: string
  /** 通路類型代碼，如 `convenience_store`；中文標籤取自 `FoodNutritionOptions.vendor_channels` */
  channel: string
  channel_label: string
  sort_order: number
  is_active: boolean
}

/** `GET /v1/food-categories/`：啟用中的分類（選單與篩選用） */
export interface FoodCategory {
  id: number
  code: string
  name: string
  sort_order: number
  is_active: boolean
}

export interface FoodOptionItem {
  value: string
  label: string
}

/** `GET /v1/options/` 的 `data.nutrition`：過敏原與通路的中文標籤不要寫死，一律取自這裡 */
export interface FoodNutritionOptions {
  vendor_channels: FoodOptionItem[]
  allergens: FoodOptionItem[]
}

export interface FoodItem {
  id: number
  /** 每筆食物的穩定身分，不管線上線下建立都保證有（見 SyncUUIDMixin），本地目錄快取拿它當主鍵 */
  client_uuid: string
  display_title: string
  name: string
  brand: string | null
  description: string | null
  image_url?: string | null

  /** 在哪些廠商買得到（可空陣列）；名稱已內嵌 */
  vendors: FoodVendorBrief[]
  category_id: number | null
  category_name: string | null
  /** 製造商，僅供顯示 */
  manufacturer: string | null
  /** 後端算好的來源顯示文字（廠商｜品牌），不要自己組；null 代表不顯示這一行 */
  source_label: string | null
  /** 每份咖啡因（mg）；部分飲料是標示上限值 */
  caffeine: number | null
  /** 過敏原代碼。`null` = 未知（絕不能當成安全）；`[]` = 來源標示沒有 */
  allergens: string[] | null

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

  /** 整組取代（PATCH）；最多 10 個，須為啟用中的廠商 */
  vendor_ids?: number[]
  /** PATCH 傳 null 代表清除 */
  category_id?: number | null
  /** 每份毫克；null = 未知／清除 */
  caffeine?: number | null
  /** `null` = 未知；`[]` = 確認沒有 */
  allergens?: string[] | null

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

  vendor_ids?: number[]
  category_id?: number | null
  caffeine?: number | null
  allergens?: string[] | null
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
  vendor_id?: number
  /** 廠商通路類型代碼，如 `convenience_store` */
  channel?: string
  category_id?: number
}
