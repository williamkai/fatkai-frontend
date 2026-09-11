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
  /** 成功回傳上傳後的圖片 URL，失敗回傳 null；呼叫端需要拿到 URL 時（例如目錄型 feature 的本機
   *  優先模式，上傳目標是本機鏡像記的 serverId，list 裡顯示的是不同的合成 id，樂觀更新對不上，
   *  要另外自行把 URL patch 回本機鏡像），用回傳值而不是只看 list 有沒有被更新。 */
  uploadImage: (id: number, file: File) => Promise<string | null>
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

  const uploadImage = async (id: number, file: File): Promise<string | null> => {
    if (requireOnline && !isOnline.value) {
      ElMessage.warning(OFFLINE_MSG)
      return null
    }
    if (isUploading.value || isBusy?.()) {
      ElMessage.warning(busyMessage)
      return null
    }

    const validationError = validateImageUpload(file)
    if (validationError) {
      ElMessage.warning(validationError)
      return null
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
        return res.data.url
      }

      ElMessage.error(res.message || '圖片上傳失敗')
      return null
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '圖片上傳失敗')
      return null
    } finally {
      isUploading.value = false
    }
  }

  return { isUploading, isOnline, uploadImage }
}
