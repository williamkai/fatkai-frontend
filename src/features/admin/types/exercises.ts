import type { ExerciseItem } from '@/features/exercise-library/types'

export type AdminExerciseItem = Omit<ExerciseItem, 'created_at' | 'updated_at'>

export type AdminExerciseSortBy = 'updated_at' | 'created_at' | 'name' | 'part' | 'exercise_type'

export interface AdminExerciseQueryParams {
  keyword?: string
  is_public?: boolean | null
  creator_id?: number | null
  page?: number
  per_page?: number
  sort_by?: AdminExerciseSortBy
  order?: 'asc' | 'desc'
}

export interface AdminExerciseFileUploadItem {
  id: number
  url: string
  filename: string | null
}

export interface ExerciseImageSyncResult {
  /** 本次補上代表圖片的 Private Fork 數量 */
  updated_count: number
}
