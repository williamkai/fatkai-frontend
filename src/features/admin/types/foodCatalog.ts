import type { FoodCategory, FoodVendor } from '@/features/food-library/types'

/** Admin 清單含已停用項目，欄位同使用者端 */
export type AdminFoodVendor = FoodVendor
export type AdminFoodCategory = FoodCategory

export interface AdminFoodVendorCreate {
  /** 穩定代碼（小寫英數與底線，2–30 字，建立後不可改） */
  code: string
  name: string
  channel: string
  sort_order?: number
  is_active?: boolean
}

export interface AdminFoodVendorUpdate {
  name?: string
  channel?: string
  sort_order?: number
  is_active?: boolean
}

export interface AdminFoodCategoryCreate {
  code: string
  name: string
  sort_order?: number
  is_active?: boolean
}

export interface AdminFoodCategoryUpdate {
  name?: string
  sort_order?: number
  is_active?: boolean
}

/** 匯入檔的單筆商品（離線腳本已正規化；前端只做結構檢查，欄位細節由後端預檢） */
export interface FoodImportItem {
  vendor_product_code: string
  name: string
  category_code: string
  [key: string]: unknown
}

export interface FoodImportOptions {
  on_existing: 'skip' | 'update'
  include_edited: boolean
  update_forks: boolean
  update_brand: boolean
}

export interface FoodImportRequest extends FoodImportOptions {
  dry_run: boolean
  vendor_code: string
  items: FoodImportItem[]
}

export type FoodImportStatus = 'created' | 'linked' | 'updated' | 'skipped' | 'failed'

export interface FoodImportItemResult {
  index: number
  vendor_product_code: string
  name: string
  status: FoodImportStatus
  reason: string | null
  food_item_id: number | null
  forks_updated: number
}

export interface FoodImportResult {
  dry_run: boolean
  created: number
  linked: number
  updated: number
  skipped: number
  forks_updated: number
  failed: number
  items: FoodImportItemResult[]
}

/** 廠商／分類共用表單的值；分類沒有 channel（留空） */
export interface FoodMetaFormValue {
  code: string
  name: string
  channel: string
  sort_order: number
  is_active: boolean
}
