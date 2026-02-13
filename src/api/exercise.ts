// src/api/exercise.ts
import request from '@/utils/request'
import type { PaginatedData, ExerciseScope } from '@/utils/types' // 1. 引入全域型別

// ==========================================
//  1. Response Interfaces
// ==========================================

export interface ExerciseItem {
  id: number
  name: string
  part: string | null
  type: string | null
  description: string | null

  is_public: boolean
  original_exercise_id: number | null

  created_at: string
  updated_at: string
}

// ★★★ 移除本地的 PaginationMeta 和 ExerciseListPayload ★★★

// ==========================================
//  2. Input Interfaces
// ==========================================

export interface CreateExerciseData {
  name: string
  part?: string
  type?: string
  description?: string
}

export interface UpdateExerciseData {
  name?: string
  part?: string
  type?: string
  description?: string
}

export interface ExerciseQueryParams {
  keyword?: string
  page?: number
  per_page?: number
  scope?: ExerciseScope
  sort_by?: 'updated_at' | 'created_at' | 'name' | 'part' | 'type'
  order?: 'asc' | 'desc'
}

// ==========================================
//  3. API Functions
// ==========================================

export const exerciseAPI = {
  /**
   * 建立新動作
   */
  create: (data: CreateExerciseData) => {
    return request.post<ExerciseItem>('/v1/exercises/', data)
  },

  /**
   * 搜尋動作列表
   * ★★★ 修正：回傳 PaginatedData<ExerciseItem> ★★★
   */
  list: (params?: ExerciseQueryParams) => {
    return request.get<PaginatedData<ExerciseItem>>('/v1/exercises/', {
      params,
    })
  },

  /**
   * 獲取單一動作詳情
   */
  getById: (id: number) => {
    return request.get<ExerciseItem>(`/v1/exercises/${id}`)
  },

  /**
   * 更新動作
   */
  update: (id: number, data: UpdateExerciseData) => {
    return request.patch<ExerciseItem>(`/v1/exercises/${id}`, data)
  },

  /**
   * 刪除動作
   */
  delete: (id: number) => {
    return request.delete<void>(`/v1/exercises/${id}`)
  },
}
