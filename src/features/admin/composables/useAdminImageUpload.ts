import type { Ref } from 'vue'

import type { ApiResponse } from '@/core/types'
import { isServerUnreachable } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

const IMAGE_OPERATION_IN_PROGRESS_MSG = '目前有圖片操作進行中，請稍後再試'

export interface AdminImageUploadableItem {
  id: number
  image_url?: string | null
}

export interface AdminImageUploadApi<TUploadResult extends { url: string }> {
  upload: (id: number, file: File) => Promise<ApiResponse<TUploadResult>>
  syncForkImages: (id: number) => Promise<ApiResponse<{ updated_count: number }>>
  bulkSyncForkImages: (dryRun: boolean) => Promise<ApiResponse<{ updated_count: number }>>
}

export interface UseAdminImageUploadReturn {
  isUploading: Ref<boolean>
  isSyncing: Ref<boolean>
  uploadImage: (id: number, file: File) => Promise<string | null>
  syncImages: (id: number) => Promise<void>
  bulkSyncImages: (label: string) => Promise<void>
}

/**
 * 後台「代表圖片上傳／同步至私人 Fork」共用邏輯。
 * 供 useAdminExercise / useAdminFood 共用，避免兩份幾乎相同的上傳/同步實作各自維護。
 * 上傳本身的通用部分（防重疊、檔案驗證、樂觀更新）交給 useCatalogImageUpload；
 * syncImages 是 admin 專屬功能，留在這裡並和上傳共用同一個「操作進行中」狀態。
 */
export function useAdminImageUpload<
  TItem extends AdminImageUploadableItem,
  TUploadResult extends { url: string },
>(api: AdminImageUploadApi<TUploadResult>, list: Ref<TItem[]>): UseAdminImageUploadReturn {
  const isSyncing = ref(false)

  const { isUploading, uploadImage } = useCatalogImageUpload({
    list,
    upload: api.upload,
    requireOnline: false,
    isBusy: () => isSyncing.value,
    busyMessage: IMAGE_OPERATION_IN_PROGRESS_MSG,
  })

  const syncImages = async (id: number): Promise<void> => {
    if (isUploading.value || isSyncing.value) {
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

  /** 批量同步：先 dry-run 預覽，管理者確認後才實際寫入。 */
  const bulkSyncImages = async (label: string): Promise<void> => {
    if (isUploading.value || isSyncing.value) {
      ElMessage.warning(IMAGE_OPERATION_IN_PROGRESS_MSG)
      return
    }

    isSyncing.value = true

    try {
      const preview = await api.bulkSyncForkImages(true)

      if (!preview.result) {
        ElMessage.error(preview.message || '批量同步預覽失敗')
        return
      }

      if (preview.data.updated_count === 0) {
        ElMessage.info(`沒有需要同步的${label}圖片`)
        return
      }

      try {
        await ElMessageBox.confirm(
          `預計將代表圖片補上 ${preview.data.updated_count} 個空白 Fork，確定要同步嗎？`,
          `批量同步${label}圖片`,
        )
      } catch {
        return
      }

      const res = await api.bulkSyncForkImages(false)

      if (res.result) {
        ElMessage.success(`批量同步完成！已更新 ${res.data.updated_count} 個 Fork 的圖片`)
      } else {
        ElMessage.error(res.message || '批量同步失敗')
      }
    } catch (error: unknown) {
      showComposableApiErrorToast(
        error,
        isServerUnreachable(error)
          ? '連線逾時或中斷，批量同步結果未確定，請重新預覽確認'
          : '批量同步失敗',
      )
    } finally {
      isSyncing.value = false
    }
  }

  return {
    isUploading,
    isSyncing,
    uploadImage,
    syncImages,
    bulkSyncImages,
  }
}
