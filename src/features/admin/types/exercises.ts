import type { ExerciseItem } from '@/features/exercise-library/types'

export type AdminExerciseItem = ExerciseItem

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

export interface ExerciseImageBulkSyncResult {
  /** true 代表僅預覽，未寫入任何資料 */
  dry_run: boolean
  /** 本次（或預覽時將會）補上代表圖片的 Private Fork 數量 */
  updated_count: number
}
