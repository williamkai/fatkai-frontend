/** 對齊後端 OpenAPI「Image Transform」分組（ImageTransformRead 等） */
export type ImageTransformStatus = 'pending' | 'succeeded' | 'failed'

/** Job 上的風格參照；風格被刪除後仍保留（軟刪除） */
export interface StyleRef {
  id: number
  code: string
  name: string
}

/** 一般使用者可調整、也會顯示在 Job 上的參數；Job 上的 seed 一定是實際使用的值 */
export interface UserParams {
  strength: number
  steps: number
  guidance_scale: number
  seed: number
}

export interface ImageTransformRead {
  id: number
  /** 試跑 Job 為 null */
  style: StyleRef | null
  is_trial: boolean
  /** 舊資料（v2 之前）為 null */
  params: UserParams | null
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

export interface NumberRange {
  min: number
  max: number
  step: number
}

export interface ImageTransformStyleDefaults {
  strength: number
  steps: number
  guidance_scale: number
  seed: number | null
}

export interface ImageTransformStyleOption {
  id: number
  code: string
  name: string
  description: string
  defaults: ImageTransformStyleDefaults
}

export interface ImageTransformLimits {
  strength: NumberRange
  steps: NumberRange
  guidance_scale: NumberRange
  seed: NumberRange
}

/** GET /image-transforms/options：只含啟用中的風格，依 sort_order、id 排序 */
export interface ImageTransformOptions {
  styles: ImageTransformStyleOption[]
  limits: ImageTransformLimits
}

/** 上傳表單的可調參數；seed 為 null 表示留空（沿用風格預設，風格預設也是 null 時隨機） */
export interface ImageTransformParamsForm {
  strength: number
  steps: number
  guidance_scale: number
  seed: number | null
}

/** 建立 Job：只帶使用者改過的參數，省略的由後端沿用風格預設（風格預設可超出使用者範圍） */
export interface CreateImageTransformData {
  file: File
  style_id: number
  strength?: number
  steps?: number
  guidance_scale?: number
  seed?: number
}
