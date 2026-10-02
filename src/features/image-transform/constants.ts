import type { ImageTransformStatus, UserParams } from './types'

export const IMAGE_TRANSFORM_STATUS_LABEL: Record<ImageTransformStatus, string> = {
  pending: '處理中',
  succeeded: '已完成',
  failed: '失敗',
}

export const IMAGE_TRANSFORM_STATUS_TAG_TYPE: Record<
  ImageTransformStatus,
  'warning' | 'success' | 'danger'
> = {
  pending: 'warning',
  succeeded: 'success',
  failed: 'danger',
}

/** 可調參數的顯示名稱（上傳表單進階設定與詳情頁共用） */
export const IMAGE_TRANSFORM_PARAM_LABEL: Record<keyof UserParams, string> = {
  strength: '轉換強度',
  steps: '生成步數',
  guidance_scale: '風格引導',
  seed: '隨機種子',
}

/** 後端同時 pending 上限（超過會回 400 BIZ_RULE_VIOLATION） */
export const MAX_PENDING_IMAGE_TRANSFORMS = 3

/** 列表與詳情共用的刪除確認文案 */
export const IMAGE_TRANSFORM_DELETE_CONFIRM =
  '確定要刪除這筆轉換紀錄嗎？此操作無法復原，未被使用的原圖與結果圖也會一併刪除；已被其他內容使用的圖片會保留。'

/** 輪詢間隔：前 30 秒每 5 秒（涵蓋快速完成），之後退避到每 25 秒（涵蓋生成式模型的長時間處理）；
 *  想立刻看結果的使用者可以在詳情頁手動重新整理 */
export const POLL_INTERVAL_MS = 5000
export const POLL_BACKOFF_INTERVAL_MS = 25_000
export const POLL_BACKOFF_AFTER_MS = 30_000

/** 原圖大小上限；對齊後端 MAX_IMAGE_TRANSFORM_SOURCE_SIZE（比一般圖片上傳的 10 MB 寬鬆） */
export const MAX_IMAGE_TRANSFORM_SOURCE_BYTES = 50 * 1024 * 1024
