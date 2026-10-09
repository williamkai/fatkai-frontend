import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  CreateFoodData,
  FoodImageUploadResult,
  FoodCategory,
  FoodItem,
  FoodNutritionOptions,
  FoodQueryParams,
  FoodSyncItem,
  FoodSyncParams,
  FoodVendor,
  UpdateFoodData,
} from '../types'

export const foodItemAPI = {
  create: (data: CreateFoodData) => {
    return request.post<FoodItem>('/v1/food-items/', data)
  },

  list: (params?: FoodQueryParams) => {
    return request.get<PaginatedData<FoodItem>>('/v1/food-items/', {
      params,
    })
  },

  /** 本地目錄快取 Pull sync 用：依 updated_at 游標分頁取得異動（所有 Public + 自己的 Private，含已刪除） */
  sync: (params?: FoodSyncParams) => {
    return request.get<PaginatedData<FoodSyncItem>>('/v1/food-items/sync', {
      params,
    })
  },

  getById: (id: number) => {
    return request.get<FoodItem>(`/v1/food-items/${id}`)
  },

  update: (id: number, data: UpdateFoodData) => {
    return request.patch<FoodItem>(`/v1/food-items/${id}`, data)
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/food-items/${id}`)
  },

  uploadImage: (id: number, file: File) => {
    const formData = new FormData()
    formData.append('file', file)

    return request.patch<FoodImageUploadResult>(`/v1/food-items/${id}/image`, formData, {
      // 0（無限等待）在手機上若請求卡死會永遠沒有錯誤提示；給足夠大檔案上傳的時間，
      // 但仍要有上限，卡住時才會逾時報錯讓使用者知道、按鈕也才會恢復可再試一次。
      timeout: 120000,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  },
}

/** 啟用中的廠商清單（不分頁），選單與篩選用 */
export const foodVendorAPI = {
  list: () => request.get<FoodVendor[]>('/v1/food-vendors/'),
}

/** 啟用中的分類清單（不分頁），選單與篩選用 */
export const foodCategoryAPI = {
  list: () => request.get<FoodCategory[]>('/v1/food-categories/'),
}

export const foodNutritionOptionsAPI = {
  /** `/v1/options/` 回傳整包 app 選項，這裡只取 nutrition 子集 */
  get: () => request.get<{ nutrition: FoodNutritionOptions }>('/v1/options/'),
}
