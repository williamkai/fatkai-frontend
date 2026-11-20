import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { validateImageUpload } from '@/core/utils/imageUpload'
import { fileAPI } from '@/features/file/api'

import type { ProductImageFormItem } from '../types'

export interface UseAdminShopImageUploadReturn {
  isUploading: Ref<boolean>
  /** 逐張驗證並上傳；回傳成功的圖片（失敗的已各自提示），供表單加入圖片清單 */
  uploadImages: (files: File[]) => Promise<ProductImageFormItem[]>
}

/**
 * 商品圖片「選了就傳」：圖片先上傳成檔案取得 id，存商品時只送 id 清單。
 * 最後沒有存進商品的檔案會成為孤兒，由後端的孤兒清除回收。
 */
export function useAdminShopImageUpload(): UseAdminShopImageUploadReturn {
  const isUploading = ref(false)

  const uploadOne = async (file: File): Promise<ProductImageFormItem | null> => {
    const invalid = validateImageUpload(file)
    if (invalid) {
      ElMessage.warning(`${file.name}：${invalid}`)
      return null
    }
    try {
      const response = await fileAPI.upload(file)
      if (response.result && response.data) {
        return { file_id: response.data.id, url: response.data.url }
      }
      ElMessage.error(response.message || `${file.name} 上傳失敗`)
    } catch (error: unknown) {
      showComposableApiErrorToast(error, `${file.name} 上傳失敗`)
    }
    return null
  }

  const uploadImages = async (files: File[]): Promise<ProductImageFormItem[]> => {
    if (isUploading.value) {
      ElMessage.warning('圖片上傳中，請稍後再試')
      return []
    }
    isUploading.value = true
    try {
      const uploaded: ProductImageFormItem[] = []
      // 依序上傳以保持使用者選取的順序，且後端上傳有頻率限制
      for (const file of files) {
        const item = await uploadOne(file)
        if (item) uploaded.push(item)
      }
      return uploaded
    } finally {
      isUploading.value = false
    }
  }

  return { isUploading, uploadImages }
}
