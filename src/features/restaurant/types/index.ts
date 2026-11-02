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
