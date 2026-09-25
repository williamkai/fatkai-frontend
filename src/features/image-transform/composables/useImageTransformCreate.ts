import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { validateImageUpload } from '@/core/utils/imageUpload'
import { imageTransformAPI } from '../api'
import type { ImageTransformRead, ImageTransformStyle } from '../types'

export interface UseImageTransformCreateReturn {
  selectedFile: Ref<File | null>
  /** 本機預覽用 object URL，換檔／卸載時會 revoke */
  previewUrl: Ref<string | null>
  style: Ref<ImageTransformStyle>
  isSubmitting: Ref<boolean>
  selectFile: (file: File) => void
  clearFile: () => void
  /** 成功回傳新建立的 Job（status 為 pending），失敗回傳 null */
  submit: () => Promise<ImageTransformRead | null>
}

export function useImageTransformCreate(): UseImageTransformCreateReturn {
  const selectedFile = ref<File | null>(null)
  const previewUrl = ref<string | null>(null)
  const style = ref<ImageTransformStyle>('cartoon')
  const isSubmitting = ref(false)

  const revokePreview = (): void => {
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = null
  }

  const selectFile = (file: File): void => {
    // 先擋掉格式／大小明顯不合規的檔案（對齊後端 10 MB 與 JPG/PNG/GIF/WebP），實際內容仍由後端判定
    const validationError = validateImageUpload(file)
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
    if (!file || isSubmitting.value) return null
    isSubmitting.value = true
    try {
      const res = await imageTransformAPI.create({ file, style: style.value })
      if (!res.result) {
        ElMessage.error(res.message || '上傳失敗')
        return null
      }
      ElMessage.success('已送出，正在處理中')
      clearFile()
      return res.data
    } catch (error) {
      // 400（pending 上限／檔案不合法）、403、429、503 等都已由全域 handleError 顯示後端訊息
      showComposableApiErrorToast(error, '上傳失敗，請稍後再試')
      return null
    } finally {
      isSubmitting.value = false
    }
  }

  onUnmounted(revokePreview)

  return { selectedFile, previewUrl, style, isSubmitting, selectFile, clearFile, submit }
}
