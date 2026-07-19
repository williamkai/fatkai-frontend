import { AppError } from '@/core/http/errors'
import { SystemModuleCode } from '@/core/types'
import { resolveApiUrl } from '@/core/utils/url'
import { fileAPI } from '@/features/file/api'
import { useAuthStore } from '@/stores/auth'
import type { ComputedRef } from 'vue'

const NO_FILES_UPLOAD_MSG = '貼圖／上傳圖片需先開通檔案模組（FILES）'
const INVALID_UPLOAD_URL_MSG = '伺服器回傳了無效的圖片網址'
const DEFAULT_IMAGE_ALT_TEXT = '上傳圖片'
const MAX_IMAGE_ALT_TEXT_LENGTH = 120
const MAX_IMAGE_SIZE_BYTES = 50 * 1024 * 1024
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp'])

interface UploadImageResult {
  markdown: string | null
  error: string | null
}

/**
 * 將使用者可控制的檔名轉成安全的 Markdown 圖片替代文字。
 *
 * 檔名屬於不可信任輸入，不可直接組成 Markdown 後交給編輯器：
 * - 移除副檔名
 * - 移除控制字元
 * - 移除 HTML 與 Markdown 結構字元
 * - 合併連續空白
 * - 限制最大長度
 */
function sanitizeMarkdownImageAltText(fileName: string): string {
  const withoutExtension = fileName.replace(/\.[^.]+$/, '')

  const sanitized = withoutExtension
    .normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[\\[\]()<>"'`&]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  return sanitized.slice(0, MAX_IMAGE_ALT_TEXT_LENGTH) || DEFAULT_IMAGE_ALT_TEXT
}

/**
 * 將後端回傳的圖片路徑解析成可插入 Markdown 的 HTTP(S) URL。
 *
 * 不允許 javascript:、data:、blob: 等 scheme，並編碼可能破壞
 * Markdown destination 結構的括號。
 */
function resolveSafeImageUrl(rawUrl: string): string | null {
  if (!rawUrl.trim()) return null

  try {
    const resolvedUrl = new URL(resolveApiUrl(rawUrl), window.location.origin)

    if (resolvedUrl.protocol !== 'http:' && resolvedUrl.protocol !== 'https:') {
      return null
    }

    return resolvedUrl.toString().replace(/\(/g, '%28').replace(/\)/g, '%29')
  } catch {
    return null
  }
}

function validateImageUpload(file: File): string | null {
  if (file.size === 0) return '不能上傳空白圖片檔案'

  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return '僅支援 JPEG、PNG、GIF、WebP 圖片'
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return '圖片大小超過限制（最大 50 MB）'
  }

  return null
}

export interface UseNoteUploadReturn {
  canUploadImages: ComputedRef<boolean>
  uploadImage: (file: File) => Promise<UploadImageResult>
}

export function useNoteUpload(): UseNoteUploadReturn {
  const authStore = useAuthStore()
  const canUploadImages = computed(() => authStore.hasModule(SystemModuleCode.FILES))

  const uploadImage = async (file: File): Promise<UploadImageResult> => {
    /*
     * 上傳錯誤由 Vditor handler 回傳並顯示 inline tip。
     * 此處不可再顯示 ElMessage，避免一次操作出現兩份錯誤回饋。
     */
    if (!canUploadImages.value) {
      return {
        markdown: null,
        error: NO_FILES_UPLOAD_MSG,
      }
    }

    const validationError = validateImageUpload(file)
    if (validationError) {
      return {
        markdown: null,
        error: validationError,
      }
    }

    try {
      const res = await fileAPI.upload(file)

      if (res.result && res.data) {
        const fullUrl = resolveSafeImageUrl(res.data.url)

        if (!fullUrl) {
          return {
            markdown: null,
            error: INVALID_UPLOAD_URL_MSG,
          }
        }

        const safeAltText = sanitizeMarkdownImageAltText(file.name)
        const markdown = `![${safeAltText}](${fullUrl})\n`

        ElMessage.success('圖片上傳成功')

        return {
          markdown,
          error: null,
        }
      }

      return {
        markdown: null,
        error: res.message || '上傳失敗',
      }
    } catch (error: unknown) {
      const message =
        error instanceof AppError && error.message.trim() ? error.message : '圖片上傳發生未預期錯誤'

      return {
        markdown: null,
        error: message,
      }
    }
  }

  return {
    canUploadImages,
    uploadImage,
  }
}
