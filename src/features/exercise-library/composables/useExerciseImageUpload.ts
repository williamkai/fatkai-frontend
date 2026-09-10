import type { ComputedRef, Ref } from 'vue'

import { useOnlineStatus } from '@/core/offline/useOnlineStatus'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { validateImageUpload } from '@/core/utils/imageUpload'
import { exerciseAPI } from '../api'
import type { ExerciseItem } from '../types'

const IMAGE_OPERATION_IN_PROGRESS_MSG = '目前有圖片上傳進行中，請稍後再試'
const OFFLINE_MSG = '離線狀態無法上傳圖片，請連上網路後再試'

export interface UseExerciseImageUploadReturn {
  isUploading: Ref<boolean>
  isOnline: Ref<boolean>
  uploadImage: (id: number, file: File) => Promise<boolean>
}

/**
 * 一般使用者的動作代表圖片上傳：目標若是公開根項目，全站可見的圖片會直接替換（Wiki
 * 協作模式，比照 PATCH /v1/exercises/{id} 修改文字欄位）；目標若是自己的 Fork，只會
 * 換成自己上傳的新檔案，不影響公開根或其他使用者的 Fork。後端依 exercise_id 自動判斷，
 * 前端不需要分流，只需要依權限決定要不要顯示按鈕（見呼叫端的 canUploadImage）。
 */
export function useExerciseImageUpload(
  list: Ref<ExerciseItem[]> | ComputedRef<ExerciseItem[]>,
): UseExerciseImageUploadReturn {
  const { isOnline } = useOnlineStatus()
  const isUploading = ref(false)

  const uploadImage = async (id: number, file: File): Promise<boolean> => {
    if (!isOnline.value) {
      ElMessage.warning(OFFLINE_MSG)
      return false
    }
    if (isUploading.value) {
      ElMessage.warning(IMAGE_OPERATION_IN_PROGRESS_MSG)
      return false
    }

    const validationError = validateImageUpload(file)
    if (validationError) {
      ElMessage.warning(validationError)
      return false
    }

    isUploading.value = true
    try {
      const res = await exerciseAPI.uploadImage(id, file)

      if (res.result) {
        ElMessage.success('圖片上傳成功')
        const item = list.value.find((item) => item.id === id)
        if (item) {
          item.image_url = res.data.url
        }
        return true
      }

      ElMessage.error(res.message || '圖片上傳失敗')
      return false
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '圖片上傳失敗')
      return false
    } finally {
      isUploading.value = false
    }
  }

  return { isUploading, isOnline, uploadImage }
}
