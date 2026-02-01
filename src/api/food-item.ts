// src/api/food-item.ts
import service from '@/utils/request'
import type { FoodScope } from '@/utils/types'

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

// 分頁資訊 (PaginationMetaSchema)
export interface PaginationMeta {
  total: number
  pages: number
  per_page: number
  current_page: number
}

// 列表回傳結構 (FoodListData)
export interface FoodListPayload {
  items: FoodItem[]
  pagination: PaginationMeta
}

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

// 更新食物 (FoodUpdateInput) - 扁平且全選填
// 使用 Partial<CreateFoodData> 也可以，但為了明確定義，這裡手動列出比較清楚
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

// 搜尋參數 (FoodSearchQuery)
export interface FoodQueryParams {
  keyword?: string
  page?: number
  per_page?: number
  scope: FoodScope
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
    // 泛型 T 直接填入最終資料型別 FoodItem
    return service.post<FoodItem>('/v1/food-items/', data)
  },

  /**
   * 搜尋食物列表
   */
  list: (params?: FoodQueryParams) => {
    // 泛型 T 直接填入 FoodListPayload
    return service.get<FoodListPayload>('/v1/food-items/', {
      params,
    })
  },

  /**
   * 獲取單一食物詳情
   */
  getById: (id: number) => {
    return service.get<FoodItem>(`/v1/food-items/${id}`)
  },

  /**
   * 更新食物
   */
  update: (id: number, data: UpdateFoodData) => {
    return service.patch<FoodItem>(`/v1/food-items/${id}`, data)
  },

  /**
   * 刪除食物 (假設回傳被刪除的項目，或是 void)
   */
  delete: (id: number) => {
    return service.delete<FoodItem>(`/v1/food-items/${id}`)
  },
}
