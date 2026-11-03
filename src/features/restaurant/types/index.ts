import type { components, operations } from '@/core/types/generated/openapi'

/** 型別來自後端 OpenAPI；後端欄位異動時重新產生 openapi.d.ts，這裡會直接報錯 */
type Schemas = components['schemas']

export type MenuItem = Schemas['MenuItemRead']
export type MenuItemCreate = Schemas['MenuItemCreate']
export type MenuItemUpdate = Schemas['MenuItemUpdate']
export type MenuItemFileUpload = Schemas['FileUploadResponse']

type MenuItemListQuery = NonNullable<
  operations['list_menu_items_v1_admin_restaurant_menu_items__get']['parameters']['query']
>

export type MenuItemSortBy = NonNullable<MenuItemListQuery['sort_by']>
export type MenuItemOrder = NonNullable<MenuItemListQuery['order']>

/** 列表查詢參數：`keyword` 空字串與 `is_active = null`（全部）由 composable 在送出前移除 */
export interface MenuItemQueryParams {
  page?: number
  per_page?: number
  keyword?: string
  is_active?: boolean | null
  sort_by?: MenuItemSortBy
  order?: MenuItemOrder
}

/** 表單狀態：營養素一律用 number，description 空字串代表「沒有說明」 */
export interface MenuItemFormValue {
  name: string
  description: string
  price: number
  calories: number
  protein: number
  fat: number
  carbohydrates: number
  sodium: number
  is_active: boolean
}

export type MealType = Schemas['MealType']
export type MealSessionStatus = Schemas['MealSessionStatus']
export type MealSessionCreate = Schemas['MealSessionCreate']
export type MealSessionUpdate = Schemas['MealSessionUpdate']
export type MealSessionRead = Schemas['MealSessionRead']

type MealSessionListQuery = NonNullable<
  operations['list_meal_sessions_v1_admin_restaurant_sessions__get']['parameters']['query']
>

/** 日期篩選以 undefined 表示「不限」，其餘沿用產生的查詢參數型別 */
export interface MealSessionQueryParams {
  page?: number
  per_page?: number
  start_date?: string
  end_date?: string
  status?: MealSessionListQuery['status']
  meal_type?: MealSessionListQuery['meal_type']
  order?: MealSessionListQuery['order']
}

export interface MealSessionFormValue {
  service_date: string
  meal_type: MealType
  cutoff_date: string
  cutoff_time: string
  pickup_start_time: string
  pickup_end_time: string
}

export type MealSessionItemRead = Schemas['MealSessionItemRead']
export type MealSessionItemCreate = Schemas['MealSessionItemCreate']
export type MealSessionItemUpdate = Schemas['MealSessionItemUpdate']

export type RestaurantSettingsRead = Schemas['RestaurantSettingsRead']
export type RestaurantSettingsUpdate = Schemas['RestaurantSettingsUpdate']

export type RestaurantSettingsField = Exclude<keyof RestaurantSettingsRead, 'updated_at'>

/** 表單狀態：el-input-number 清空時會給 null／undefined，存檔前由 utils 檢查 */
export type RestaurantSettingsFormValue = Record<RestaurantSettingsField, number | undefined>

export type CustomerMealSessionRead = Schemas['CustomerMealSessionRead']
export type CustomerMealSessionMenuRead = Schemas['CustomerMealSessionMenuRead']
export type CustomerMenuEntryRead = Schemas['CustomerMenuEntryRead']

/** 顧客端餐次列表查詢：只有分頁（fatkai-api#21 第 6 節） */
export interface CustomerMealSessionQueryParams {
  page?: number
  per_page?: number
}

export type CartItemQuantityUpdate = Schemas['CartItemQuantityUpdate']
export type CartNutritionTotal = Schemas['CartNutritionTotal']
export type CartItemRead = Schemas['CartItemRead']
export type CartRead = Schemas['CartRead']
export type MyCartsRead = Schemas['MyCartsRead']
