import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { validateImageUpload } from '@/core/utils/imageUpload'
import { adminImageTransformAPI } from '../api'
import type { GenerationParams, ImageTransformTrialRead } from '../types'
import {
  cloneGenerationParams,
  createDefaultGenerationParams,
  validateGenerationParams,
} from '../utils/imageTransformParams'

export interface UseAdminImageTransformTrialReturn {
  /** 預覽由 BaseImagePickField 自行處理 */
  selectedFile: Ref<File | null>
  params: Ref<GenerationParams>
  isSubmitting: Ref<boolean>
  /** 最近一次送出的試跑 Job；結果由 useImageTransformDetail 依 id 輪詢 */
  trialJob: Ref<ImageTransformTrialRead | null>
  /** 最近一次送出時的參數快照，「存成新風格」用 */
  lastTrialParams: Ref<GenerationParams | null>
  selectFile: (file: File) => void
  clearFile: () => void
  submit: () => Promise<void>
}

export function useAdminImageTransformTrial(): UseAdminImageTransformTrialReturn {
  const selectedFile = ref<File | null>(null)
  const params = ref<GenerationParams>(createDefaultGenerationParams())
  const isSubmitting = ref(false)
  const trialJob = ref<ImageTransformTrialRead | null>(null)
  const lastTrialParams = ref<GenerationParams | null>(null)

  const selectFile = (file: File): void => {
    const validationError = validateImageUpload(file)
    if (validationError) {
      ElMessage.warning(validationError)
      return
    }
    selectedFile.value = file
  }

  const clearFile = (): void => {
    selectedFile.value = null
  }

  const submit = async (): Promise<void> => {
    const file = selectedFile.value
    if (isSubmitting.value) return
    if (!file) {
      ElMessage.warning('請先選擇圖片')
      return
    }
    const warning = validateGenerationParams(params.value)
    if (warning) {
      ElMessage.warning(warning)
      return
    }
    // 試跑保留原圖，方便同一張圖換參數連續比較
    const snapshot = { ...cloneGenerationParams(params.value), prompt: params.value.prompt.trim() }
    isSubmitting.value = true
    try {
      const res = await adminImageTransformAPI.createTrial(file, snapshot)
      if (!res.result) {
        ElMessage.error(res.message || '試跑送出失敗')
        return
      }
      trialJob.value = res.data
      lastTrialParams.value = snapshot
      ElMessage.success('已送出試跑，正在處理中')
    } catch (error) {
      // 400（檔案不在模型清單／pending 上限）、409（worker 未上線）等以後端訊息為準
      showComposableApiErrorToast(error, '試跑送出失敗')
    } finally {
      isSubmitting.value = false
    }
  }

  return {
    selectedFile,
    params,
    isSubmitting,
    trialJob,
    lastTrialParams,
    selectFile,
    clearFile,
    submit,
  }
}
