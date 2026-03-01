import service from '@/utils/request'
import type { PaginatedData } from '@/utils/types'
// ==========================================
//  1. Response Interfaces (對應後端巢狀結構)
// ==========================================

export interface DietLogItem {
  id: number
  food_item_id: number | null
  record_at: string
  meal_type: number
  meal_type_name: string
  serving_count: number
  // 快照資訊
  snapshot_food_name: string
  snapshot_brand: string | null
  snapshot_unit: string | null
  // 紀錄當下的營養素
  logged_calories: number
  logged_protein: number
  logged_fat: number
  logged_carbs: number
  logged_sodium: number
  display_title: string
}

// 對應後端 DailySummary
export interface DailySummary {
  start_date: string
  end_date: string
  total_calories: number
  total_protein: number
  total_fat: number
  total_carbohydrates: number
  total_sodium: number
  record_count: number
}

// 暫存籃中單項紀錄的介面 (包含顯示用的欄位)
export interface BasketItem extends CreateDietLogData {
  name: string
  calories: number
  unit: string
}

// ==========================================
//  2. Input Interfaces
// ==========================================

export interface CreateDietLogData {
  food_item_id: number
  serving_count: number
  meal_type?: number
  record_at?: string
}

export interface BatchCreateDietLogData {
  items: CreateDietLogData[]
}

export interface UpdateDietLogData {
  serving_count?: number
  meal_type?: number
  record_at?: string
}

export interface DietLogQueryParams {
  start_date?: string // ★ list 可為空，summary 必填
  end_date?: string   // ★ list 可為空，summary 必填
  meal_type?: number  // ★ 對齊後端: 新增餐別篩選
  page?: number
  per_page?: number
}

// ==========================================
//  3. API Functions
// ==========================================

export const dietLogAPI = {
  create: (data: CreateDietLogData) => {
    return service.post<DietLogItem>('/v1/diet-logs/', data)
  },

  createBatch: (data: BatchCreateDietLogData) => {
    return service.post<DietLogItem[]>('/v1/diet-logs/batch', data)
  },

  list: (params: DietLogQueryParams) => {
    return service.get<PaginatedData<DietLogItem>>('/v1/diet-logs/', { params })
  },

  getSummary: (params: DietLogQueryParams) => {
    return service.get<DailySummary>('/v1/diet-logs/summary', { params })
  },

  update: (id: number, data: UpdateDietLogData) => {
    return service.patch<DietLogItem>(`/v1/diet-logs/${id}`, data)
  },

  delete: (id: number) => {
    return service.delete<boolean>(`/v1/diet-logs/${id}`)
  },
}
