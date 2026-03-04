// features/_template/types/index.ts

export type ExerciseScope = 'all' | 'mine' | 'smart'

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
