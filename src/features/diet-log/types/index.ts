export const MEAL_TYPE = {
  BREAKFAST: 'breakfast',
  LUNCH: 'lunch',
  DINNER: 'dinner',
  SNACK: 'snack',
} as const

export type MealType = (typeof MEAL_TYPE)[keyof typeof MEAL_TYPE]

export const MEAL_TYPE_LABEL: Record<MealType, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '點心',
}

export interface DietLogItem {
  id: number
  /** 每筆飲食紀錄的穩定身分，不管線上線下建立都保證有（見 SyncUUIDMixin），本地鏡像拿它當主鍵 */
  client_uuid: string
  food_item_id: number | null
  record_at: string
  meal_type: MealType
  meal_type_label: string
  serving_count: number
  snapshot_food_name: string
  snapshot_brand: string | null
  snapshot_unit: string | null
  logged_calories: number
  logged_protein: number
  logged_fat: number
  logged_carbs: number
  logged_sodium: number
  display_title: string
  /** 供 Pull sync 判斷「有沒有更新」的游標欄位 */
  updated_at: string
}

/** `GET /v1/diet-logs/sync` 專用：多帶 deleted_at，非 null 代表這筆已被刪除 */
export interface DietLogSyncItem extends DietLogItem {
  deleted_at: string | null
}

export interface DietLogSyncParams {
  /** 上次同步游標（ISO 時間字串）；省略代表本機尚無本地鏡像，取全部歷史 */
  since?: string
  /** keyset 游標：與 since 併用，取 (updated_at, id) 大於此組合的資料（忽略 page） */
  after_id?: number
  page?: number
  per_page?: number
}

export interface DailySummary {
  target_date: string
  total_calories: number
  total_protein: number
  total_fat: number
  total_carbohydrates: number
  total_sodium: number
  record_count: number
}

/** 籃內項目尚未指定餐別，送出批次時才統一套用 activeMealType */
export interface BasketItem extends Omit<CreateDietLogData, 'meal_type'> {
  name: string
  brand?: string | null
  calories: number
  protein: number
  fat: number
  carbohydrates: number
  unit: string
  image_url?: string | null
}

/** 購物籃內所有項目（已乘份數）的營養合計 */
export interface BasketNutrientTotals {
  calories: number
  protein: number
  fat: number
  carbohydrates: number
}

export type BasketComparisonKey = 'calories' | 'protein' | 'fat' | 'carbs'

/** 購物籃對照儀表板的一列：已吃 + 購物籃 vs 目標 */
export interface BasketComparisonRow {
  key: BasketComparisonKey
  label: string
  unit: string
  target: number
  consumed: number
  basket: number
  projected: number
  /** 已吃佔目標比例（0–1，供進度條） */
  consumedRatio: number
  /** 購物籃佔目標比例（0–1，接在已吃之後；總和超過 1 時被截斷） */
  basketRatio: number
  /** 加入後是否超過目標；目標為 0 時不判斷 */
  isOver: boolean
  /** 「還剩 120」／「超出 30」 */
  gapText: string
}

export interface CreateDietLogData {
  food_item_id: number
  serving_count: number
  meal_type: MealType
  record_at?: string
  /**
   * 供後端以 (user, client_uuid) 做冪等建立：同一筆紀錄的重試（回應遺失、離線降級）必須沿用同一個 UUID，
   * 才不會重複建立。basket 項目在加入時就固定一個；省略時 createBatchLog 會在該次呼叫內自行產生並沿用。
   */
  client_uuid?: string
}

export interface BatchCreateDietLogData {
  /** 批量新增項目（最多 100 筆，對齊後端 DIET_LOG_BATCH_MAX_ITEMS） */
  items: CreateDietLogData[]
}

export interface UpdateDietLogData {
  serving_count?: number
  meal_type?: MealType
  record_at?: string
}

export interface DietLogQueryParams {
  start_date?: string
  end_date?: string
  meal_type?: MealType
  page?: number
  per_page?: number
}

export interface MacroDetail {
  target: number
  consumed: number
  remaining: number
  is_excess: boolean
}

export interface NutritionTargetComparison {
  calories: MacroDetail
  protein: MacroDetail
  fat: MacroDetail
  carbs: MacroDetail
}

export interface MacroRatio {
  protein_calories: number
  fat_calories: number
  carbs_calories: number
  protein_ratio: number
  fat_ratio: number
  carbs_ratio: number
}

export interface MealGroupSummary {
  meal_type: MealType
  meal_type_label: string
  total_calories: number
  logs: DietLogItem[]
}

export interface DailyDietDashboard {
  target_date: string
  meal_groups: MealGroupSummary[]
  macro_ratio: MacroRatio
  nutrition_target_comparison: NutritionTargetComparison | null
}

export interface DietLogDashboardParams {
  target_date: string
}
