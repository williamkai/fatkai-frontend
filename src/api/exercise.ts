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
  exercise_type: string | null
  description: string | null

  is_public: boolean
  creator_id: number | null
  parent_id: number | null

  created_at: string
  updated_at: string
}

// ==========================================
//  2. Input Interfaces
// ==========================================

export interface CreateExerciseData {
  name: string
  part?: string
  exercise_type?: string
  description?: string
}

export interface UpdateExerciseData {
  name?: string
  part?: string
  exercise_type?: string
  description?: string
}

export interface ExerciseQueryParams {
  keyword?: string
  page?: number
  per_page?: number
  scope?: ExerciseScope
  sort_by?: 'updated_at' | 'created_at' | 'name' | 'part' | 'exercise_type'
  order?: 'asc' | 'desc'
}

// ==========================================
//  3. API Functions
// ==========================================

export const exerciseAPI = {
  create: (data: CreateExerciseData) => {
    return request.post<ExerciseItem>('/v1/exercises/', data)
  },

  list: (params?: ExerciseQueryParams) => {
    return request.get<PaginatedData<ExerciseItem>>('/v1/exercises/', {
      params,
    })
  },

  getById: (id: number) => {
    return request.get<ExerciseItem>(`/v1/exercises/${id}`)
  },

  update: (id: number, data: UpdateExerciseData) => {
    return request.patch<ExerciseItem>(`/v1/exercises/${id}`, data)
  },

  delete: (id: number) => {
    // ★ 對齊後端回傳 ResponseSchema[bool]
    return request.delete<boolean>(`/v1/exercises/${id}`)
  },
}
