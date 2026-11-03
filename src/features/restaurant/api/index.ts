// HTTP only：無 ElMessage、無業務邏輯
import request from '@/core/http/request'
import type { ApiResponse, PaginatedData } from '@/core/types'

import type {
  CartItemQuantityUpdate,
  CartRead,
  CustomerMealSessionMenuRead,
  CustomerMealSessionQueryParams,
  CustomerMealSessionRead,
  MealSessionCreate,
  MealSessionItemCreate,
  MealSessionItemRead,
  MealSessionItemUpdate,
  MealSessionQueryParams,
  MealSessionRead,
  MealSessionUpdate,
  MenuItem,
  MenuItemCreate,
  MenuItemFileUpload,
  MenuItemQueryParams,
  MenuItemUpdate,
  MyCartsRead,
  RestaurantSettingsRead,
  RestaurantSettingsUpdate,
} from '../types'

const BASE = '/v1/admin/restaurant/menu-items'

export const adminMenuItemAPI = {
  list: (params: MenuItemQueryParams) =>
    request.get<PaginatedData<MenuItem>>(`${BASE}/`, { params }),
  getById: (id: number) => request.get<MenuItem>(`${BASE}/${id}`),
  create: (data: MenuItemCreate) => request.post<MenuItem>(`${BASE}/`, data),
  update: (id: number, data: MenuItemUpdate) => request.patch<MenuItem>(`${BASE}/${id}`, data),
  upload: (id: number, file: File): Promise<ApiResponse<MenuItemFileUpload>> => {
    const formData = new FormData()
    formData.append('file', file)

    return request.patch<MenuItemFileUpload>(`${BASE}/${id}/image`, formData, {
      timeout: 0,
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  /** 軟刪除；餐次備料量 slice 起，仍被餐次使用時回 409 */
  delete: (id: number) => request.delete<boolean>(`${BASE}/${id}`),
}

const SESSIONS_BASE = '/v1/admin/restaurant/sessions'

export const adminMealSessionAPI = {
  list: (params: MealSessionQueryParams): Promise<ApiResponse<PaginatedData<MealSessionRead>>> =>
    request.get<PaginatedData<MealSessionRead>>(`${SESSIONS_BASE}/`, { params }),
  getById: (id: number): Promise<ApiResponse<MealSessionRead>> =>
    request.get<MealSessionRead>(`${SESSIONS_BASE}/${id}`),
  create: (data: MealSessionCreate): Promise<ApiResponse<MealSessionRead>> =>
    request.post<MealSessionRead>(`${SESSIONS_BASE}/`, data),
  update: (id: number, data: MealSessionUpdate): Promise<ApiResponse<MealSessionRead>> =>
    request.patch<MealSessionRead>(`${SESSIONS_BASE}/${id}`, data),
  delete: (id: number): Promise<ApiResponse<boolean>> =>
    request.delete<boolean>(`${SESSIONS_BASE}/${id}`),
  publish: (id: number): Promise<ApiResponse<MealSessionRead>> =>
    request.post<MealSessionRead>(`${SESSIONS_BASE}/${id}/publish`),
  close: (id: number): Promise<ApiResponse<MealSessionRead>> =>
    request.post<MealSessionRead>(`${SESSIONS_BASE}/${id}/close`),
  cancel: (id: number): Promise<ApiResponse<MealSessionRead>> =>
    request.post<MealSessionRead>(`${SESSIONS_BASE}/${id}/cancel`),
}

export const adminMealSessionItemAPI = {
  list: (sessionId: number): Promise<ApiResponse<MealSessionItemRead[]>> =>
    request.get<MealSessionItemRead[]>(`${SESSIONS_BASE}/${sessionId}/items/`),
  add: (
    sessionId: number,
    data: MealSessionItemCreate,
  ): Promise<ApiResponse<MealSessionItemRead>> =>
    request.post<MealSessionItemRead>(`${SESSIONS_BASE}/${sessionId}/items/`, data),
  update: (
    sessionId: number,
    itemId: number,
    data: MealSessionItemUpdate,
  ): Promise<ApiResponse<MealSessionItemRead>> =>
    request.patch<MealSessionItemRead>(`${SESSIONS_BASE}/${sessionId}/items/${itemId}`, data),
  remove: (sessionId: number, itemId: number): Promise<ApiResponse<boolean>> =>
    request.delete<boolean>(`${SESSIONS_BASE}/${sessionId}/items/${itemId}`),
}

/** 單一資源，路徑結尾不加斜線（fatkai-api#20 第 6 節） */
const SETTINGS_PATH = '/v1/admin/restaurant/settings'

export const adminRestaurantSettingsAPI = {
  get: (): Promise<ApiResponse<RestaurantSettingsRead>> =>
    request.get<RestaurantSettingsRead>(SETTINGS_PATH),
  /** 只帶要改的欄位；與現有值相同時後端不更新 updated_at */
  update: (data: RestaurantSettingsUpdate): Promise<ApiResponse<RestaurantSettingsRead>> =>
    request.patch<RestaurantSettingsRead>(SETTINGS_PATH, data),
}

/** 顧客端：只要登入、不需模組；列表結尾有斜線、單筆沒有（fatkai-api#21 第 6 節） */
const CUSTOMER_SESSIONS_BASE = '/v1/restaurant/sessions'

export const restaurantSessionAPI = {
  list: (
    params: CustomerMealSessionQueryParams,
  ): Promise<ApiResponse<PaginatedData<CustomerMealSessionRead>>> =>
    request.get<PaginatedData<CustomerMealSessionRead>>(`${CUSTOMER_SESSIONS_BASE}/`, { params }),
  getMenu: (id: number): Promise<ApiResponse<CustomerMealSessionMenuRead>> =>
    request.get<CustomerMealSessionMenuRead>(`${CUSTOMER_SESSIONS_BASE}/${id}`),
}

/** 購物車一律以登入者查詢，路徑沒有購物車 id；購物車結束或沒有購物車時 data 為 null（fatkai-api#22 第 6 節） */
export const restaurantCartAPI = {
  /** 設成這個數量（0 = 移除），不是加上 */
  setItemQuantity: (
    sessionId: number,
    mealSessionItemId: number,
    data: CartItemQuantityUpdate,
  ): Promise<ApiResponse<CartRead | null>> =>
    request.put<CartRead | null>(
      `${CUSTOMER_SESSIONS_BASE}/${sessionId}/cart/items/${mealSessionItemId}`,
      data,
    ),
  getSessionCart: (sessionId: number): Promise<ApiResponse<CartRead | null>> =>
    request.get<CartRead | null>(`${CUSTOMER_SESSIONS_BASE}/${sessionId}/cart`),
  listMine: (): Promise<ApiResponse<MyCartsRead>> =>
    request.get<MyCartsRead>('/v1/restaurant/carts'),
}
