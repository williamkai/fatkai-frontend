import {
  GENERATION_PARAMS_LIMITS,
  IMAGE_TRANSFORM_STYLE_CODE_PATTERN,
  IMAGE_TRANSFORM_STYLE_LIMITS,
  RECOMMENDED_GENERATION_PARAMS,
} from '../constants/imageTransform'
import type { GenerationParams, ImageTransformModelFile } from '../types'

/** 新增風格／試跑表單的起始值（實測建議值）；主模型與 prompt 需由管理員決定 */
export function createDefaultGenerationParams(): GenerationParams {
  return {
    base_model: '',
    loras: [],
    prompt: '',
    negative_prompt: RECOMMENDED_GENERATION_PARAMS.negativePrompt,
    strength: RECOMMENDED_GENERATION_PARAMS.strength,
    ...recommendedAdvancedParams(),
  }
}

/** 進階設定的建議值；「恢復建議值」只重設這些欄位，不動模型、LoRA、prompt 與強度 */
export function recommendedAdvancedParams(): Pick<
  GenerationParams,
  'steps' | 'guidance_scale' | 'size' | 'seed' | 'clip_skip' | 'scheduler'
> {
  return {
    steps: RECOMMENDED_GENERATION_PARAMS.steps,
    guidance_scale: RECOMMENDED_GENERATION_PARAMS.guidanceScale,
    size: RECOMMENDED_GENERATION_PARAMS.size,
    seed: null,
    clip_skip: RECOMMENDED_GENERATION_PARAMS.clipSkip,
    scheduler: 'dpmpp_2m_karras',
  }
}

/** 深拷貝（loras 陣列與其中物件），避免表單編輯直接改到列表資料 */
export function cloneGenerationParams(params: GenerationParams): GenerationParams {
  return { ...params, loras: params.loras.map((lora) => ({ ...lora })) }
}

/** 只有 SD 1.5 可用 */
export function filterSd15Models(
  models: ImageTransformModelFile[],
  kind: ImageTransformModelFile['kind'],
): ImageTransformModelFile[] {
  return models.filter((model) => model.kind === kind && model.base === 'sd15')
}

/** 把 LoRA 建議標籤加到 prompt 尾端（逗號分隔）；已存在就不重複加 */
export function appendPromptTag(prompt: string, tag: string): string {
  const parts = prompt
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
  if (parts.includes(tag)) return prompt
  return [...parts, tag].join(', ')
}

function isInRange(value: number, range: { min: number; max: number }): boolean {
  return value >= range.min && value <= range.max
}

/** 送出前的同步檢查；回傳第一個錯誤訊息，沒問題回傳 null。檔案是否存在仍以後端檢查為準 */
export function validateGenerationParams(params: GenerationParams): string | null {
  const limits = GENERATION_PARAMS_LIMITS
  if (!params.base_model) return '請選擇主模型'
  if (params.loras.length > limits.maxLoras) return `LoRA 最多 ${limits.maxLoras} 個`
  if (params.loras.some((lora) => !lora.file)) return '請為每個 LoRA 選擇檔案，或移除空白列'
  if (params.loras.some((lora) => !isInRange(lora.scale, limits.loraScale))) {
    return `LoRA 權重需介於 ${limits.loraScale.min}～${limits.loraScale.max}`
  }
  const prompt = params.prompt.trim()
  if (!prompt || prompt.length > limits.promptMaxLength)
    return `Prompt 需為 1～${limits.promptMaxLength} 字`
  if (params.negative_prompt.length > limits.promptMaxLength)
    return `Negative prompt 最多 ${limits.promptMaxLength} 字`
  if (!(params.strength > 0 && params.strength <= 1)) return '轉換強度需大於 0 且不超過 1'
  if (!Number.isInteger(params.steps) || !isInRange(params.steps, limits.steps)) {
    return `步數需為 ${limits.steps.min}～${limits.steps.max} 的整數`
  }
  if (!isInRange(params.guidance_scale, limits.guidanceScale))
    return `風格引導需介於 ${limits.guidanceScale.min}～${limits.guidanceScale.max}`
  if (!isInRange(params.size, limits.size) || params.size % limits.size.step !== 0) {
    return `輸出尺寸需為 ${limits.size.min}～${limits.size.max} 且為 ${limits.size.step} 的倍數`
  }
  return null
}

export interface ImageTransformStyleFormValues {
  code: string
  name: string
  description: string
  sort_order: number
}

/** 風格基本欄位檢查；code 只在新增時檢查（建立後不可修改） */
export function validateStyleFields(
  values: ImageTransformStyleFormValues,
  isCreate: boolean,
): string | null {
  const limits = IMAGE_TRANSFORM_STYLE_LIMITS
  if (isCreate && !IMAGE_TRANSFORM_STYLE_CODE_PATTERN.test(values.code)) {
    return '代碼需以小寫英文開頭，只能包含小寫英數與底線，長度 2～30'
  }
  const name = values.name.trim()
  if (!name || name.length > limits.nameMaxLength) return `名稱需為 1～${limits.nameMaxLength} 字`
  if (values.description.length > limits.descriptionMaxLength)
    return `說明最多 ${limits.descriptionMaxLength} 字`
  if (!Number.isInteger(values.sort_order) || !isInRange(values.sort_order, limits.sortOrder)) {
    return `排序需為 ${limits.sortOrder.min}～${limits.sortOrder.max} 的整數`
  }
  return null
}
