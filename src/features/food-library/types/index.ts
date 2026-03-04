// features/_template/types/index.ts

export type FoodScope = 'all' | 'mine' | 'smart'

export interface FoodItem {
  id: number
  display_title: string
  name: string
  brand: string | null
  description: string | null

  serving_amount: number
  serving_unit: string
  total_servings: number

  calories: number
  protein: number
  fat: number
  carbohydrates: number
  saturated_fat: number | null
  trans_fat: number | null
  sugar: number | null
  fiber: number | null
  sodium: number | null

  is_public: boolean
  creator_id: number | null // ★ 對齊後端新增
  parent_id: number | null // ★ 對齊後端新增

  created_at: string
  updated_at: string
}

// ==========================================
//  2. Input Interfaces
// ==========================================

export interface CreateFoodData {
  name: string
  brand?: string
  description?: string

  serving_amount?: number
  serving_unit?: string
  total_servings?: number

  calories: number
  protein: number
  fat: number
  carbohydrates: number

  saturated_fat?: number
  trans_fat?: number
  sugar?: number
  fiber?: number
  sodium?: number
}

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

export interface FoodQueryParams {
  keyword?: string
  page?: number
  per_page?: number
  scope?: FoodScope
  sort_by?: 'updated_at' | 'created_at' | 'calories' | 'protein' | 'fat' | 'carbohydrates'
  order?: 'asc' | 'desc'
}
