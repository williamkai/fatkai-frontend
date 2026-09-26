import type { ImageTransformStatus, ImageTransformStyle } from './types'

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

export const IMAGE_TRANSFORM_STYLE_OPTIONS: {
  value: ImageTransformStyle
  label: string
  description: string
}[] = [
  { value: 'cartoon', label: '動畫風格', description: '日系動畫的平塗色塊與乾淨線條' },
  { value: 'illustration', label: '插畫風格', description: '暖色調、深色輪廓的精緻插畫' },
]

/** 後端同時 pending 上限（超過會回 400 BIZ_RULE_VIOLATION） */
export const MAX_PENDING_IMAGE_TRANSFORMS = 3

/** 輪詢間隔：前 30 秒每 5 秒（涵蓋快速完成），之後退避到每 25 秒（涵蓋生成式模型的長時間處理）；
 *  想立刻看結果的使用者可以在詳情頁手動重新整理 */
export const POLL_INTERVAL_MS = 5000
export const POLL_BACKOFF_INTERVAL_MS = 25_000
export const POLL_BACKOFF_AFTER_MS = 30_000
