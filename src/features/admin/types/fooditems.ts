export interface AdminFoodItemFileUploadItem {
  id: number
  url: string
  filename: string | null
}

export interface FoodImageSyncResult {
  /** 本次補上代表圖片的 Private Fork 數量 */
  updated_count: number
}
