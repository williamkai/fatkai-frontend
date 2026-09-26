/** 對齊後端 OpenAPI「Image Transform」分組（ImageTransformRead 等） */
export type ImageTransformStyle = 'cartoon' | 'illustration'
export type ImageTransformStatus = 'pending' | 'succeeded' | 'failed'

export interface ImageTransformRead {
  id: number
  style: ImageTransformStyle
  status: ImageTransformStatus
  /** 只有 failed 時有值，可直接顯示給使用者 */
  error_message: string | null
  /** 原圖檔案被 admin 刪除時為 null */
  source_url: string | null
  /** 只有 succeeded 時有值；結果檔被刪除時也可能為 null */
  result_url: string | null
  created_at: string
  completed_at: string | null
}

export interface ImageTransformListParams {
  page?: number
  per_page?: number
}

export interface CreateImageTransformData {
  file: File
  style: ImageTransformStyle
}
