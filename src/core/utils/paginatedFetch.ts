/**
 * 依分頁 API 連續抓取區間資料，直到齊全或達上限（M-R2-20）。
 */
import type { PaginatedData } from '@/core/types'

/** 區間歷史（Workout／Body Metric）單次載入上限；後端 per_page 上限為 100（M-R2-20） */
export const HISTORY_RANGE_PAGE_SIZE = 100
export const HISTORY_RANGE_MAX_ITEMS = 500

export interface FetchPaginatedRangeResult<T> {
  items: T[]
  total: number
  incomplete: boolean
}

export interface FetchPaginatedRangeOptions<T> {
  fetchPage: (page: number, perPage: number) => Promise<PaginatedData<T>>
  maxItems?: number
  perPage?: number
  /** 回傳 true 表示請求已過期，應中止且不採用結果 */
  isStale?: () => boolean
}

/**
 * 從 page 1 連續抓取；若中途 isStale 則回傳 null。
 */
export async function fetchPaginatedRange<T>(
  options: FetchPaginatedRangeOptions<T>,
): Promise<FetchPaginatedRangeResult<T> | null> {
  const maxItems = options.maxItems ?? HISTORY_RANGE_MAX_ITEMS
  const perPage = options.perPage ?? HISTORY_RANGE_PAGE_SIZE
  const isStale = options.isStale ?? (() => false)

  const items: T[] = []
  let total = 0
  let page = 1
  let totalPages = 1

  while (page <= totalPages && items.length < maxItems) {
    if (isStale()) return null

    const data = await options.fetchPage(page, perPage)
    if (isStale()) return null

    total = data.total
    totalPages = Math.max(1, data.total_pages)
    items.push(...data.items)

    if (data.items.length === 0) break
    page += 1
  }

  if (items.length > maxItems) {
    items.length = maxItems
  }

  const incomplete = total > items.length
  return { items, total, incomplete }
}
