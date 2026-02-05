// src/api/exercise.ts
import service from '@/utils/request'
import type { ExerciseScope } from '@/utils/types'

// ==========================================
//  1. Response Interfaces (對應後端輸出結構)
// ==========================================

// 對應後端 ExerciseItemSchema
export interface ExerciseItem {
  id: number
  name: string
  part: string | null // 訓練部位 (如: 胸、背)
  type: string | null // 器材類型 (如: 槓鈴、啞鈴)
  description: string | null // 筆記

  is_public: boolean
  original_exercise_id: number | null

  created_at: string
  updated_at: string
}

// 分頁資訊 (對應後端 PaginationMetaSchema)
export interface PaginationMeta {
  total: number
  pages: number
  per_page: number
  current_page: number
}

// 列表回傳結構 (對應 ExerciseListData)
export interface ExerciseListPayload {
  items: ExerciseItem[]
  pagination: PaginationMeta
}

// ==========================================
//  2. Input Interfaces (對應後端輸入結構)
// ==========================================

// 建立動作 (ExerciseCreateInput)
export interface CreateExerciseData {
  name: string
  part?: string // 選填
  type?: string // 選填
  description?: string // 選填
}

// 更新動作 (ExerciseUpdateInput)
export interface UpdateExerciseData {
  name?: string
  part?: string
  type?: string
  description?: string
}

// 搜尋參數 (ExerciseSearchQuery)
export interface ExerciseQueryParams {
  keyword?: string
  page?: number
  per_page?: number
  scope?: ExerciseScope // smart, mine, all
  sort_by?: 'updated_at' | 'created_at' | 'name' | 'part' | 'type'
  order?: 'asc' | 'desc'
}

// ==========================================
//  3. API Functions
// ==========================================

export const exerciseAPI = {
  /**
   * 建立新動作
   * POST /v1/exercises/
   */
  create: (data: CreateExerciseData) => {
    return service.post<ExerciseItem>('/v1/exercises/', data)
  },

  /**
   * 搜尋動作列表
   * GET /v1/exercises/
   */
  list: (params?: ExerciseQueryParams) => {
    return service.get<ExerciseListPayload>('/v1/exercises/', {
      params,
    })
  },

  /**
   * 獲取單一動作詳情
   * GET /v1/exercises/:id
   */
  getById: (id: number) => {
    return service.get<ExerciseItem>(`/v1/exercises/${id}`)
  },

  /**
   * 更新動作
   * PATCH /v1/exercises/:id
   */
  update: (id: number, data: UpdateExerciseData) => {
    return service.patch<ExerciseItem>(`/v1/exercises/${id}`, data)
  },

  /**
   * 刪除動作
   * DELETE /v1/exercises/:id
   */
  delete: (id: number) => {
    return service.delete<ExerciseItem>(`/v1/exercises/${id}`)
  },
}
