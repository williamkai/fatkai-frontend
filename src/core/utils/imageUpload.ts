export const MAX_IMAGE_SIZE_BYTES = 50 * 1024 * 1024
export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
])

/** 對齊後端 file 上傳限制（MIME 白名單／MAX_FILE_SIZE），送出前先擋下明顯不合規的圖片檔案。 */
export function validateImageUpload(file: File): string | null {
  if (file.size === 0) return '不能上傳空白圖片檔案'

  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return '僅支援 JPEG、PNG、GIF、WebP 圖片'
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return '圖片大小超過限制（最大 50 MB）'
  }

  return null
}
