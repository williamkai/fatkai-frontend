import service from '@/utils/request'
import type { PaginatedData } from '@/utils/types'
// ==========================================
//  1. Response Interfaces (對應後端巢狀結構)
// ==========================================

export interface DietNutrients {
  calories: number
  protein: number
  fat: number
  carbohydrates: number
  sodium: number
}

export interface DietRecordInfo {
  food_name: string
  brand: string | null
  unit: string | null
  nutrients: DietNutrients
}

// 對應後端 DietLogItemData
export interface DietLogItem {
  id: number
  food_item_id: number
  record_at: string
  meal_type: number
  meal_type_name: string
  serving_count: number
  // 快照資訊：直接從後端第一層讀取
  snapshot_food_name: string
  snapshot_brand: string | null
  snapshot_unit: string | null
  // 紀錄當下的營養素 (已計算完畢)
  logged_calories: number
  logged_protein: number
  logged_fat: number
  logged_carbs: number
  logged_sodium: number
  display_title: string
}

// 對應後端 DailySummaryData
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
  name: string // 顯示食物名稱
  calories: number // 顯示預算熱量
  unit: string // 單位
}

// ==========================================
//  2. Input Interfaces (接收前端資料)
// ==========================================

// POST /v1/diet-logs/
export interface CreateDietLogData {
  food_item_id: number
  serving_count: number
  meal_type?: number // 預設 1
  record_at?: string // ISO 格式字串
}

// POST /v1/diet-logs/batch
export interface BatchCreateDietLogData {
  items: CreateDietLogData[]
}

// PATCH /v1/diet-logs/:id
export interface UpdateDietLogData {
  serving_count?: number
  meal_type?: number
  record_at?: string
}

// GET /v1/diet-logs/ (Query Params)
export interface DietLogQueryParams {
  start_date: string // YYYY-MM-DD
  end_date: string // YYYY-MM-DD
  page?: number // 預設 1
  size?: number // 預設 20
}

// ==========================================
//  3. API Functions
// ==========================================

export const dietLogAPI = {
  /**
   * 新增飲食紀錄
   */
  create: (data: CreateDietLogData) => {
    return service.post<DietLogItem>('/v1/diet-logs/', data)
  },

  /**
   * 批量新增飲食紀錄
   */
  createBatch: (data: BatchCreateDietLogData) => {
    return service.post<DietLogItem[]>('/v1/diet-logs/batch', data)
  },

  /**
   * 查詢區間飲食紀錄
   */
  list: (params: DietLogQueryParams) => {
    return service.get<PaginatedData<DietLogItem>>('/v1/diet-logs/', { params })
  },

  /**
   * 獲取區間營養加總
   */
  getSummary: (params: DietLogQueryParams) => {
    return service.get<DailySummary>('/v1/diet-logs/summary', { params })
  },

  /**
   * 更新飲食紀錄
   */
  update: (id: number, data: UpdateDietLogData) => {
    return service.patch<DietLogItem>(`/v1/diet-logs/${id}`, data)
  },

  /**
   * 刪除紀錄
   */
  delete: (id: number) => {
    return service.delete<DietLogItem>(`/v1/diet-logs/${id}`)
  },
}
