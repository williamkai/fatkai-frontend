export interface AdminExerciseFileUploadItem {
  id: number
  url: string
  filename: string | null
}

export interface ExerciseImageSyncResult {
  /** 本次補上代表圖片的 Private Fork 數量 */
  updated_count: number
}
