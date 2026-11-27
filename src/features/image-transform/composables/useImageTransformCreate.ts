import type { ComputedRef, Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { validateImageUpload } from '@/core/utils/imageUpload'
import { imageTransformAPI } from '../api'
import { MAX_IMAGE_TRANSFORM_SOURCE_BYTES } from '../constants'
import type {
  CreateImageTransformData,
  ImageTransformLimits,
  ImageTransformOptions,
  ImageTransformParamsForm,
  ImageTransformRead,
  ImageTransformStyleOption,
  NumberRange,
} from '../types'
import type { ImageTransformPreset } from '../utils/jobPreset'

export interface UseImageTransformCreateReturn {
  selectedFile: Ref<File | null>
  /** 本機預覽用 object URL，換檔／卸載時會 revoke */
  previewUrl: Ref<string | null>
  /** 可選風格（只含啟用中的），選項尚未載入時為空陣列 */
  styles: ComputedRef<ImageTransformStyleOption[]>
  limits: ComputedRef<ImageTransformLimits | null>
  isOptionsLoading: Ref<boolean>
  /** 選項載入失敗；頁面提供重新載入 */
  isOptionsError: Ref<boolean>
  /** 目前選取的風格；沒有可用風格時為 null */
  styleId: Ref<number | null>
  params: Ref<ImageTransformParamsForm>
  isSubmitting: Ref<boolean>
  fetchOptions: () => Promise<void>
  /** 切換風格並把可調參數重設為該風格的預設值 */
  selectStyle: (id: number) => void
  /** 把可調參數重設為目前風格的預設值 */
  resetParams: () => void
  selectFile: (file: File) => void
  clearFile: () => void
  /** 成功回傳新建立的 Job（status 為 pending），失敗回傳 null */
  submit: () => Promise<ImageTransformRead | null>
}

const EMPTY_PARAMS: ImageTransformParamsForm = {
  strength: 0,
  steps: 0,
  guidance_scale: 0,
  seed: null,
}

function clamp(value: number, range: NumberRange): number {
  return Math.min(range.max, Math.max(range.min, value))
}

/** 帶入的設定可能早於目前的上下限（管理員調整過），先夾回範圍內，避免送出後被 422 擋下 */
function clampParams(
  params: ImageTransformParamsForm,
  limits: ImageTransformLimits,
): ImageTransformParamsForm {
  return {
    strength: clamp(params.strength, limits.strength),
    steps: clamp(params.steps, limits.steps),
    guidance_scale: clamp(params.guidance_scale, limits.guidance_scale),
    seed: params.seed === null ? null : clamp(params.seed, limits.seed),
  }
}

/**
 * @param preset 「用相同設定再轉一次」帶入的風格與參數；選項載入後套用一次，
 *   該風格已停用時提示並改用第一個風格的預設值。
 */
export function useImageTransformCreate(
  preset: ImageTransformPreset | null = null,
): UseImageTransformCreateReturn {
  const selectedFile = ref<File | null>(null)
  const previewUrl = ref<string | null>(null)
  const options = ref<ImageTransformOptions | null>(null)
  const isOptionsLoading = ref(false)
  const isOptionsError = ref(false)
  const styleId = ref<number | null>(null)
  const params = ref<ImageTransformParamsForm>({ ...EMPTY_PARAMS })
  const isSubmitting = ref(false)
  let pendingPreset = preset

  const styles = computed(() => options.value?.styles ?? [])
  const limits = computed(() => options.value?.limits ?? null)

  const findStyle = (id: number | null): ImageTransformStyleOption | undefined =>
    styles.value.find((item) => item.id === id)

  /** 風格預設值可超出使用者範圍（管理員設定），表單顯示夾回範圍的值 */
  const displayDefaults = (style: ImageTransformStyleOption): ImageTransformParamsForm =>
    limits.value ? clampParams(style.defaults, limits.value) : { ...style.defaults }

  const resetParams = (): void => {
    const style = findStyle(styleId.value)
    params.value = style ? displayDefaults(style) : { ...EMPTY_PARAMS }
  }

  /** 只帶與表單預設值不同（使用者改過）的參數；未改的交給後端沿用風格預設，才不會因預設超出範圍被 422 擋下 */
  const changedParams = (): Omit<CreateImageTransformData, 'file' | 'style_id'> => {
    const style = findStyle(styleId.value)
    const current = params.value
    const defaults = style ? displayDefaults(style) : null
    const changed: Omit<CreateImageTransformData, 'file' | 'style_id'> = {}
    if (current.strength !== defaults?.strength) changed.strength = current.strength
    if (current.steps !== defaults?.steps) changed.steps = current.steps
    if (current.guidance_scale !== defaults?.guidance_scale) {
      changed.guidance_scale = current.guidance_scale
    }
    // seed 留空代表隨機；有填且與預設不同才送
    if (current.seed !== null && current.seed !== defaults?.seed) changed.seed = current.seed
    return changed
  }

  const selectStyle = (id: number): void => {
    if (!findStyle(id)) return
    styleId.value = id
    resetParams()
  }

  /** 選項載入後決定初始風格：先套 preset，其次保留目前選取，最後用第一個風格 */
  const applyInitialSelection = (loaded: ImageTransformOptions): void => {
    const nextPreset = pendingPreset
    pendingPreset = null
    if (nextPreset && findStyle(nextPreset.styleId)) {
      styleId.value = nextPreset.styleId
      params.value = clampParams(nextPreset.params, loaded.limits)
      return
    }
    if (nextPreset) ElMessage.warning('原本的風格已停用，已改用其他風格')
    if (findStyle(styleId.value)) return
    const first = loaded.styles[0]
    if (first) {
      selectStyle(first.id)
    } else {
      styleId.value = null
      resetParams()
    }
  }

  const fetchOptions = async (): Promise<void> => {
    isOptionsLoading.value = true
    isOptionsError.value = false
    try {
      const res = await imageTransformAPI.getOptions()
      if (!res.result) {
        ElMessage.error(res.message || '載入轉換風格失敗')
        isOptionsError.value = true
        return
      }
      options.value = res.data
      applyInitialSelection(res.data)
    } catch (error) {
      showComposableApiErrorToast(error, '載入轉換風格失敗')
      isOptionsError.value = true
    } finally {
      isOptionsLoading.value = false
    }
  }

  const revokePreview = (): void => {
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = null
  }

  const selectFile = (file: File): void => {
    // 先擋掉格式／大小明顯不合規的檔案（對齊後端 50 MB（原圖專用上限）與 JPG/PNG/GIF/WebP/AVIF），實際內容仍由後端判定
    const validationError = validateImageUpload(file, MAX_IMAGE_TRANSFORM_SOURCE_BYTES)
    if (validationError) {
      ElMessage.warning(validationError)
      return
    }
    revokePreview()
    selectedFile.value = file
    previewUrl.value = URL.createObjectURL(file)
  }

  const clearFile = (): void => {
    revokePreview()
    selectedFile.value = null
  }

  const submit = async (): Promise<ImageTransformRead | null> => {
    const file = selectedFile.value
    const selectedStyleId = styleId.value
    if (!file || selectedStyleId === null || isSubmitting.value) return null
    isSubmitting.value = true
    try {
      // 先把檔案讀進記憶體：Android 相簿／相機的檔案是延遲讀取的 content URI，
      // 放太久或在上傳途中才讀可能失敗並卡住請求；這裡讀不到就立刻提示，不進入上傳
      let payload: File
      try {
        payload = new File([await file.arrayBuffer()], file.name, { type: file.type })
      } catch {
        ElMessage.error('讀取圖片失敗，請重新選擇圖片')
        return null
      }
      const res = await imageTransformAPI.create({
        file: payload,
        style_id: selectedStyleId,
        ...changedParams(),
      })
      if (!res.result) {
        ElMessage.error(res.message || '上傳失敗')
        return null
      }
      ElMessage.success('已送出，正在處理中')
      clearFile()
      return res.data
    } catch (error) {
      // 400（pending 上限／檔案不合法）、403、404（風格已停用）、422、429、503 等都已由全域 handleError 顯示後端訊息
      showComposableApiErrorToast(error, '上傳失敗，請稍後再試')
      // 風格在頁面開著時被停用或刪除：重新載入選項，讓風格卡片與實際可選的一致
      if (error instanceof AppError && error.code === 'RES_NOT_FOUND') void fetchOptions()
      return null
    } finally {
      isSubmitting.value = false
    }
  }

  onMounted(() => {
    void fetchOptions()
  })
  onUnmounted(revokePreview)

  return {
    selectedFile,
    previewUrl,
    styles,
    limits,
    isOptionsLoading,
    isOptionsError,
    styleId,
    params,
    isSubmitting,
    fetchOptions,
    selectStyle,
    resetParams,
    selectFile,
    clearFile,
    submit,
  }
}
