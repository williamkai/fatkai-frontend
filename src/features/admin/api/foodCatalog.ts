import request from '@/core/http/request'
import type { FoodNutritionOptions } from '@/features/food-library/types'
import type {
  AdminFoodCategory,
  AdminFoodCategoryCreate,
  AdminFoodCategoryUpdate,
  AdminFoodVendor,
  AdminFoodVendorCreate,
  AdminFoodVendorUpdate,
  FoodImportRequest,
  FoodImportResult,
} from '../types'

/** 回傳全部廠商（含已停用），不分頁 */
export const adminFoodVendorAPI = {
  list: () => request.get<AdminFoodVendor[]>('/v1/admin/food-vendors/'),
  create: (data: AdminFoodVendorCreate) =>
    request.post<AdminFoodVendor>('/v1/admin/food-vendors/', data),
  update: (id: number, data: AdminFoodVendorUpdate) =>
    request.patch<AdminFoodVendor>(`/v1/admin/food-vendors/${id}`, data),
  /** 軟刪除；仍有食物使用時後端拒絕（409），請改為停用 */
  delete: (id: number) => request.delete<boolean>(`/v1/admin/food-vendors/${id}`),
}

export const adminFoodCategoryAPI = {
  list: () => request.get<AdminFoodCategory[]>('/v1/admin/food-categories/'),
  create: (data: AdminFoodCategoryCreate) =>
    request.post<AdminFoodCategory>('/v1/admin/food-categories/', data),
  update: (id: number, data: AdminFoodCategoryUpdate) =>
    request.patch<AdminFoodCategory>(`/v1/admin/food-categories/${id}`, data),
  delete: (id: number) => request.delete<boolean>(`/v1/admin/food-categories/${id}`),
}

export const adminFoodImportAPI = {
  /** 全有或全無；dry_run=true 即使有問題也回 200 並附逐筆報告 */
  import: (data: FoodImportRequest) =>
    request.post<FoodImportResult>('/v1/admin/food-items/import', data, { timeout: 120000 }),
}

/** 通路類型的中文標籤取自 `/v1/options/`（不寫死）；admin 對 food-library 只做 type-only 依賴，所以自帶一支 */
export const adminFoodOptionsAPI = {
  getNutrition: () => request.get<{ nutrition: FoodNutritionOptions }>('/v1/options/'),
}
