export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024
export const MAX_VIDEO_SIZE_BYTES = 200 * 1024 * 1024

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
])

export const ALLOWED_VIDEO_MIME_TYPES = new Set(['video/mp4', 'video/webm'])

function formatMegabytes(bytes: number): string {
  return `${Math.floor(bytes / 1024 / 1024)} MB`
}

/**
 * 部分瀏覽器／OS 不認得較新的格式（例如舊版 Safari 的 .avif），`file.type` 會是空字串。
 * 空字串不擋，直接交給後端以 magic bytes 判定；有值但不在白名單的照樣擋。
 */
function isUnknownMimeType(file: File): boolean {
  return file.type === ''
}

/** 對齊後端 file 上傳限制（MIME 白名單／MAX_IMAGE_SIZE），送出前先擋下明顯不合規的圖片檔案。 */
export function validateImageUpload(
  file: File,
  maxBytes: number = MAX_IMAGE_SIZE_BYTES,
): string | null {
  if (file.size === 0) return '不能上傳空白圖片檔案'

  if (!isUnknownMimeType(file) && !ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return '僅支援 JPG／PNG／GIF／WebP／AVIF 圖片'
  }

  if (file.size > maxBytes) {
    return `圖片大小超過限制（最大 ${formatMegabytes(maxBytes)}）`
  }

  return null
}

/**
 * 素材庫上傳的前置驗證：圖片與影片各有自己的大小上限，對齊後端 MAX_IMAGE_SIZE／MAX_VIDEO_SIZE。
 * 這裡只是先擋掉明顯不合規的檔案省一趟往返，實際型別仍由後端以 magic bytes 判定，不信任 file.type。
 */
export function validateMediaUpload(file: File): string | null {
  if (file.size === 0) return '不能上傳空白檔案'

  if (ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return file.size > MAX_IMAGE_SIZE_BYTES
      ? `圖片大小超過限制（最大 ${formatMegabytes(MAX_IMAGE_SIZE_BYTES)}）`
      : null
  }

  if (ALLOWED_VIDEO_MIME_TYPES.has(file.type)) {
    return file.size > MAX_VIDEO_SIZE_BYTES
      ? `影片大小超過限制（最大 ${formatMegabytes(MAX_VIDEO_SIZE_BYTES)}）`
      : null
  }

  // 型別不明時無法區分圖片或影片，只用較寬的影片上限先擋超大檔案，其餘交給後端判定
  if (isUnknownMimeType(file)) {
    return file.size > MAX_VIDEO_SIZE_BYTES
      ? `檔案大小超過限制（最大 ${formatMegabytes(MAX_VIDEO_SIZE_BYTES)}）`
      : null
  }

  return '僅支援圖片：JPG/PNG/GIF/WebP/AVIF；影片：MP4/WebM'
}
