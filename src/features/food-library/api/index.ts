import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  CreateFoodData,
  FoodItem,
  FoodQueryParams,
  FoodSyncItem,
  FoodSyncParams,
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
}
