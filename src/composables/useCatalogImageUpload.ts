import type { ComputedRef, Ref } from 'vue'

import { useOnlineStatus } from '@/core/offline/useOnlineStatus'
import type { ApiResponse } from '@/core/types'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { validateImageUpload } from '@/core/utils/imageUpload'

const DEFAULT_BUSY_MSG = '目前有圖片上傳進行中，請稍後再試'
const OFFLINE_MSG = '離線狀態無法上傳圖片，請連上網路後再試'

export interface CatalogImageUploadableItem {
  id: number
  image_url?: string | null
}

export interface UseCatalogImageUploadOptions<
  TItem extends CatalogImageUploadableItem,
  TUploadResult extends { url: string },
> {
  list: Ref<TItem[]> | ComputedRef<TItem[]>
  upload: (id: number, file: File) => Promise<ApiResponse<TUploadResult>>
  /** 預設 true：離線時擋下上傳。admin 後台目前一律要求在線，傳 false 跳過這個檢查。 */
  requireOnline?: boolean
  /** 呼叫端自己還有其他「操作進行中」狀態（例如 admin 的 syncImages）時，一併擋下上傳。 */
  isBusy?: () => boolean
  /** 被擋下時顯示的提示文字，預設「目前有圖片上傳進行中，請稍後再試」。 */
  busyMessage?: string
}

export interface UseCatalogImageUploadReturn {
  isUploading: Ref<boolean>
  isOnline: Ref<boolean>
  uploadImage: (id: number, file: File) => Promise<boolean>
}

/**
 * 目錄型 feature（動作庫／食物庫／後台管理）代表圖片上傳的共用邏輯：上傳中防重疊、檔案
 * 驗證、try/catch/finally、成功後樂觀更新 list 裡對應項目的 image_url。抽成共用函式避免
 * 三份幾乎逐行相同的實作各自維護、未來修一個上傳相關 bug 容易漏改其中一份。
 */
export function useCatalogImageUpload<
  TItem extends CatalogImageUploadableItem,
  TUploadResult extends { url: string },
>(options: UseCatalogImageUploadOptions<TItem, TUploadResult>): UseCatalogImageUploadReturn {
  const { list, upload, requireOnline = true, isBusy, busyMessage = DEFAULT_BUSY_MSG } = options
  const { isOnline } = useOnlineStatus()
  const isUploading = ref(false)

  const uploadImage = async (id: number, file: File): Promise<boolean> => {
    if (requireOnline && !isOnline.value) {
      ElMessage.warning(OFFLINE_MSG)
      return false
    }
    if (isUploading.value || isBusy?.()) {
      ElMessage.warning(busyMessage)
      return false
    }

    const validationError = validateImageUpload(file)
    if (validationError) {
      ElMessage.warning(validationError)
      return false
    }

    isUploading.value = true
    try {
      const res = await upload(id, file)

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
