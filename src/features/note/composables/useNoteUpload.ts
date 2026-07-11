import { AppError } from '@/core/http/errors'
import { SystemModuleCode } from '@/core/types'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { fileAPI } from '@/features/file/api'
import { useAuthStore } from '@/stores/auth'
import type { ComputedRef } from 'vue'

const baseURL = import.meta.env.VITE_API_BASE_URL || ''

const NO_FILES_UPLOAD_MSG = '貼圖／上傳圖片需先開通檔案模組（FILES）'

export interface UseNoteUploadReturn {
  canUploadImages: ComputedRef<boolean>
  uploadImage: (file: File) => Promise<{ markdown: string | null; error: string | null }>
}

export function useNoteUpload(): UseNoteUploadReturn {
  const authStore = useAuthStore()
  const canUploadImages = computed(() => authStore.hasModule(SystemModuleCode.FILES))

  const uploadImage = async (
    file: File,
  ): Promise<{ markdown: string | null; error: string | null }> => {
    if (!canUploadImages.value) {
      ElMessage.warning(NO_FILES_UPLOAD_MSG)
      return { markdown: null, error: NO_FILES_UPLOAD_MSG }
    }

    try {
      const res = await fileAPI.upload(file, 'note')
      if (res.result && res.data) {
        const rawUrl = res.data.url
        const fullUrl = rawUrl.startsWith('http') ? rawUrl : `${baseURL}${rawUrl}`
        const safeAltText = file.name.replace(/[[\]()]/g, '')
        const markdown = `![${safeAltText}](${fullUrl})\n`
        ElMessage.success('圖片上傳成功')
        return { markdown, error: null }
      } else {
        const msg = res.message || '上傳失敗'
        ElMessage.error(msg)
        return { markdown: null, error: msg }
      }
    } catch (err) {
      showComposableApiErrorToast(err, '圖片上傳發生未預期錯誤')
      const msg =
        err instanceof AppError && err.message.trim() ? err.message : '圖片上傳發生未預期錯誤'
      return { markdown: null, error: msg }
    }
  }

  return { canUploadImages, uploadImage }
}
