import type { ImageTransformScheduler } from '../types'

/** GenerationParams 的上下限，對齊後端契約（docs/planning/image-transform-style-registry.md） */
export const GENERATION_PARAMS_LIMITS = {
  maxLoras: 5,
  loraScale: { min: 0, max: 2, step: 0.05 },
  promptMaxLength: 1000,
  strength: { min: 0.01, max: 1, step: 0.05 },
  steps: { min: 1, max: 100, step: 1 },
  guidanceScale: { min: 0, max: 30, step: 0.5 },
  size: { min: 256, max: 1024, step: 8 },
  seed: { min: 0, max: 4294967295 },
  clipSkip: { min: 1, max: 4 },
} as const

export const IMAGE_TRANSFORM_SCHEDULER_OPTIONS: readonly {
  value: ImageTransformScheduler
  label: string
}[] = [
  { value: 'dpmpp_2m_karras', label: 'DPM++ 2M Karras' },
  { value: 'euler_a', label: 'Euler a' },
]

/** 風格代碼：小寫英文開頭，2～30 字的小寫英數與底線 */
export const IMAGE_TRANSFORM_STYLE_CODE_PATTERN = /^[a-z][a-z0-9_]{1,29}$/

export const IMAGE_TRANSFORM_STYLE_LIMITS = {
  nameMaxLength: 50,
  descriptionMaxLength: 200,
  sortOrder: { min: 0, max: 9999 },
} as const

/**
 * 表單建議值：2026-09 在開發機實測 ToonYou JP／Counterfeit 等 SD 1.5 動漫模型後的結論
 * （fatkai-api docs/planning/image-transform-engine.md「實測紀錄」）
 */
export const RECOMMENDED_GENERATION_PARAMS = {
  strength: 0.4,
  steps: 20,
  guidanceScale: 8,
  size: 512,
  clipSkip: 2,
  negativePrompt:
    'photo, realistic, photorealistic, blurry, lowres, text, watermark, deformed, character, person',
} as const

/** 轉換強度的快速選項；0.5 以上模型常會自行加料，因此不提供更高的快捷值 */
export const STRENGTH_PRESETS: readonly { label: string; value: number; hint: string }[] = [
  { label: '輕微', value: 0.3, hint: '幾乎是原圖，只帶一點畫風' },
  { label: '標準', value: 0.4, hint: '畫風明顯，內容仍像原圖（建議）' },
  { label: '強烈', value: 0.5, hint: '畫風最強，但可能多出原圖沒有的東西' },
]
