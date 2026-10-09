import type { FoodItem } from '@/features/food-library/types'

export type AdminFoodItem = FoodItem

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
  /** 本次補上代表圖片（檔案或外部網址）的 Private Fork 數量 */
  updated_count: number
}

export interface FoodImageBulkSyncResult {
  /** true 代表僅預覽，未寫入任何資料 */
  dry_run: boolean
  /** 缺自有圖片、可補上的 Private Fork 數量 */
  file_image_count: number
  /** 缺外部圖片網址、可補上的 Private Fork 數量 */
  external_image_count: number
  /** 本次（或預覽時將會）被更新的 Private Fork 數量 */
  updated_count: number
}
