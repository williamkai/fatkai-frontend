import type { Ref } from 'vue'

import type { ApiResponse } from '@/core/types'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { validateImageUpload } from '@/core/utils/imageUpload'

const IMAGE_OPERATION_IN_PROGRESS_MSG = '目前有圖片操作進行中，請稍後再試'

export interface AdminImageUploadableItem {
  id: number
  image_url?: string | null
}

export interface AdminImageUploadApi<TUploadResult extends { url: string }> {
  upload: (id: number, file: File) => Promise<ApiResponse<TUploadResult>>
  syncForkImages: (id: number) => Promise<ApiResponse<{ updated_count: number }>>
}

export interface UseAdminImageUploadReturn {
  isUploading: Ref<boolean>
  isSyncing: Ref<boolean>
  uploadImage: (id: number, file: File) => Promise<boolean>
  syncImages: (id: number) => Promise<void>
}

/**
 * 後台「代表圖片上傳／同步至私人 Fork」共用邏輯。
 * 供 useAdminExercise / useAdminFood 共用，避免兩份幾乎相同的上傳/同步實作各自維護。
 */
export function useAdminImageUpload<
  TItem extends AdminImageUploadableItem,
  TUploadResult extends { url: string },
>(api: AdminImageUploadApi<TUploadResult>, list: Ref<TItem[]>): UseAdminImageUploadReturn {
  const isUploading = ref(false)
  const isSyncing = ref(false)

  const isImageOperationInProgress = (): boolean => {
    return isUploading.value || isSyncing.value
  }

  const uploadImage = async (id: number, file: File): Promise<boolean> => {
    if (isImageOperationInProgress()) {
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
      const res = await api.upload(id, file)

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

  const syncImages = async (id: number): Promise<void> => {
    if (isImageOperationInProgress()) {
      ElMessage.warning(IMAGE_OPERATION_IN_PROGRESS_MSG)
      return
    }

    isSyncing.value = true

    try {
      const res = await api.syncForkImages(id)

      if (res.result) {
        ElMessage.success(`同步完成！已更新 ${res.data.updated_count} 個 Fork 的圖片`)
      } else {
        ElMessage.error(res.message || '同步失敗')
      }
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '同步失敗')
    } finally {
      isSyncing.value = false
    }
  }

  return {
    isUploading,
    isSyncing,
    uploadImage,
    syncImages,
  }
}
