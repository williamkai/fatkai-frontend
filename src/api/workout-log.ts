// src/api/workout-log.ts
import service from '@/utils/request'
import type { PaginatedData } from '@/utils/types'

// ==========================================
//  1. Response Interfaces
// ==========================================

export interface WorkoutSetItem {
  id: number
  session_id: number
  exercise_id: number
  set_order: number | null
  weight: number
  reps: number
  rpe: number | null
  rest_seconds: number | null
  // volume: number            // ★ 後端 Schema 未定義單組 volume，若為前端自行計算可保留，否則建議移除
  exercise_name: string | null
  exercise_part: string | null
}

export interface WorkoutLogItem {
  id: number
  user_id: number
  title: string | null
  note: string | null
  start_time: string
  end_time: string | null
  total_volume: number | null
  duration_minutes: number | null
  sets: WorkoutSetItem[]
}

// 分頁資訊 (通用結構)
export interface PaginationMeta {
  total: number
  pages: number
  per_page: number
  current_page: number
}

// 列表回傳結構 (對應 WorkoutLogListResponse 中的 data)
export interface WorkoutLogListPayload {
  items: WorkoutLogItem[]
  pagination: PaginationMeta
}

// ==========================================
//  2. Input Interfaces
// ==========================================

// 對應後端 WorkoutSetCreate
export interface CreateWorkoutSetData {
  exercise_id: number
  set_order?: number | null    // ★ 補上基礎欄位
  weight?: number              // 預設 0.0
  reps: number                 // ★ 對齊後端: 必填
  rpe?: number | null
  rest_seconds?: number | null
}

// 對應後端 WorkoutSessionCreate
export interface CreateWorkoutLogData {
  title?: string | null
  note?: string | null
  start_time: string           // ★ 對齊後端: 必填
  end_time?: string | null
  sets?: CreateWorkoutSetData[]// ★ 對齊後端預設為空陣列
}

// 對應後端 WorkoutSessionUpdate
export interface UpdateWorkoutLogData {
  title?: string | null
  note?: string | null
  start_time?: string | null
  end_time?: string | null
  sets?: CreateWorkoutSetData[] | null
}

// 對應後端 WorkoutSearchParams
export interface WorkoutLogQueryParams {
  keyword?: string | null
  start_date?: string | null
  end_date?: string | null
  page?: number
  per_page?: number
}

// ==========================================
//  3. API Functions
// ==========================================

export const workoutLogAPI = {
  create: (data: CreateWorkoutLogData) => {
    return service.post<WorkoutLogItem>('/v1/workout-logs/', data)
  },

  list: (params: WorkoutLogQueryParams) => {
    return service.get<PaginatedData<WorkoutLogItem>>('/v1/workout-logs/', {
      params,
    })
  },

  update: (id: number, data: UpdateWorkoutLogData) => {
    return service.patch<WorkoutLogItem>(`/v1/workout-logs/${id}`, data)
  },

  delete: (id: number) => {
    return service.delete<boolean>(`/v1/workout-logs/${id}`)
  },
}
