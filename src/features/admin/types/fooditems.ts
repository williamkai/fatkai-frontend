import type { FoodItem } from '@/features/food-library/types'

export type AdminFoodItem = Omit<FoodItem, 'created_at' | 'updated_at'>

export type AdminFoodSortBy =
  | 'name'
  | 'updated_at'
  | 'created_at'
  | 'calories'
  | 'protein'
  | 'fat'
  | 'carbohydrates'

export interface AdminFoodItemQueryParams {
  keyword?: string
  is_public?: boolean | null
  creator_id?: number | null
  page?: number
  per_page?: number
  sort_by?: AdminFoodSortBy
  order?: 'asc' | 'desc'
}

export interface AdminFoodItemFileUploadItem {
  id: number
  url: string
  filename: string | null
}

export interface FoodImageSyncResult {
  /** 本次補上代表圖片的 Private Fork 數量 */
  updated_count: number
}
