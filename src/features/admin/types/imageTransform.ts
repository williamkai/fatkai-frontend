/** 對齊後端 `/admin/image-transform` 管理 API（風格、模型清單、試跑） */
import type { ImageTransformRead } from '@/features/image-transform/types'

export type ImageTransformScheduler = 'dpmpp_2m_karras' | 'euler_a'

export interface LoraSpec {
  /** models 目錄下的 .safetensors 檔名 */
  file: string
  /** 0～2 */
  scale: number
}

/** 完整生成參數；風格與試跑共用 */
export interface GenerationParams {
  /** 主模型 .safetensors 檔名 */
  base_model: string
  /** 最多 5 個 */
  loras: LoraSpec[]
  /** 1～1000 字 */
  prompt: string
  /** 0～1000 字 */
  negative_prompt: string
  /** (0, 1] */
  strength: number
  /** 1～100 整數 */
  steps: number
  /** 0～30 */
  guidance_scale: number
  /** 256～1024，8 的倍數；輸出長邊像素 */
  size: number
  /** 0～4294967295；null = 每次隨機 */
  seed: number | null
  /** 1～4；null = 1 */
  clip_skip: number | null
  scheduler: ImageTransformScheduler
}

export interface ImageTransformStyleAdminRead {
  id: number
  /** 建立後不可修改 */
  code: string
  name: string
  description: string
  is_active: boolean
  sort_order: number
  params: GenerationParams
  created_at: string
  updated_at: string
}

export interface CreateImageTransformStyleData {
  code: string
  name: string
  description?: string
  is_active?: boolean
  sort_order?: number
  params: GenerationParams
}

/** params 需整包傳 */
export interface UpdateImageTransformStyleData {
  name?: string
  description?: string
  is_active?: boolean
  sort_order?: number
  params?: GenerationParams
}

export type ImageTransformModelKind = 'checkpoint' | 'lora'
/** 只有 sd15 可用 */
export type ImageTransformModelBase = 'sd15' | 'sdxl' | 'unknown'

export interface ImageTransformModelFile {
  filename: string
  kind: ImageTransformModelKind
  base: ImageTransformModelBase
  size_bytes: number
  /** LoRA 訓練標籤中最常出現的前幾個，可當 trigger word 參考；checkpoint 為空陣列 */
  suggested_tags: string[]
}

/** worker 未上線時為 `{ worker_online: false, updated_at: null, models: [] }` */
export interface ImageTransformModelInventory {
  worker_online: boolean
  /** worker 最後回報時間 */
  updated_at: string | null
  models: ImageTransformModelFile[]
}

/** 試跑回傳一般 Job（is_trial: true、style: null），之後用一般詳情 API 輪詢 */
export type ImageTransformTrialRead = ImageTransformRead
