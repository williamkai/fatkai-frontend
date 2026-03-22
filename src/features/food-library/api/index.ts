// src/api/food-item.ts
import request from '@/core/request' // 建議統一命名為 request
import type { PaginatedData } from '@/core/types' // ★ 引入全域型別
import type { CreateFoodData, FoodItem, FoodQueryParams, UpdateFoodData } from '../types'

export const foodItemAPI = {
  create: (data: CreateFoodData) => {
    return request.post<FoodItem>('/v1/food-items/', data)
  },

  list: (params?: FoodQueryParams) => {
    return request.get<PaginatedData<FoodItem>>('/v1/food-items/', {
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
    return request.delete<void>(`/v1/food-items/${id}`)
  },
}
