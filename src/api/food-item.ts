// src/api/food-item.ts
import request from '@/utils/request' // 建議統一命名為 request
import type { PaginatedData, FoodScope } from '@/utils/types' // ★ 引入全域型別

// ==========================================
//  1. Response Interfaces (對應後端巢狀結構)
// ==========================================

export interface ServingInfo {
  amount: number
  unit: string
  total_servings: number
}

export interface FatInfo {
  total: number
  saturated: number | null
  trans: number | null
}

export interface CarbInfo {
  total: number
  sugar: number | null
  fiber: number | null
}

export interface NutritionInfo {
  calories: number
  protein: number
  sodium: number | null
  fat_info: FatInfo
  carb_info: CarbInfo
}

// 對應後端 FoodItemSchema (巢狀)
export interface FoodItem {
  id: number
  display_title: string
  name: string
  brand: string | null
  description: string | null

  serving: ServingInfo
  nutrition: NutritionInfo

  is_public: boolean
  created_at: string
  updated_at: string
}

// ★★★ 移除本地的 PaginationMeta 和 FoodListPayload ★★★
// 我們改用全域的 PaginatedData<FoodItem>

// ==========================================
//  2. Input Interfaces (對應後端扁平結構)
// ==========================================

// 建立食物 (FoodCreateInput) - 扁平
export interface CreateFoodData {
  name: string
  brand?: string
  description?: string

  serving_amount?: number
  serving_unit?: string
  total_servings?: number

  calories: number
  protein?: number
  fat?: number
  carbohydrates?: number

  saturated_fat?: number
  trans_fat?: number
  sugar?: number
  fiber?: number
  sodium?: number
}

// 更新食物
export interface UpdateFoodData {
  name?: string
  brand?: string
  description?: string

  serving_amount?: number
  serving_unit?: string
  total_servings?: number

  calories?: number
  protein?: number
  fat?: number
  carbohydrates?: number

  saturated_fat?: number
  trans_fat?: number
  sugar?: number
  fiber?: number
  sodium?: number
}

// 搜尋參數
export interface FoodQueryParams {
  keyword?: string
  page?: number
  per_page?: number
  scope?: FoodScope // 這裡加個 ? 比較保險，或是確保呼叫時一定有傳
  sort_by?: 'updated_at' | 'created_at' | 'calories' | 'protein' | 'fat' | 'carbohydrates'
  order?: 'asc' | 'desc'
}

// ==========================================
//  3. API Functions
// ==========================================

export const foodItemAPI = {
  /**
   * 建立新食物
   */
  create: (data: CreateFoodData) => {
    return request.post<FoodItem>('/v1/food-items/', data)
  },

  /**
   * 搜尋食物列表
   * ★★★ 關鍵修正：回傳型別改為 PaginatedData<FoodItem> ★★★
   * 這樣才能被 useBaseList 正確識別
   */
  list: (params?: FoodQueryParams) => {
    return request.get<PaginatedData<FoodItem>>('/v1/food-items/', {
      params,
    })
  },

  /**
   * 獲取單一食物詳情
   */
  getById: (id: number) => {
    return request.get<FoodItem>(`/v1/food-items/${id}`)
  },

  /**
   * 更新食物
   */
  update: (id: number, data: UpdateFoodData) => {
    return request.patch<FoodItem>(`/v1/food-items/${id}`, data)
  },

  /**
   * 刪除食物
   */
  delete: (id: number) => {
    return request.delete<void>(`/v1/food-items/${id}`)
  },
}
