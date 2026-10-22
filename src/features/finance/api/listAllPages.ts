import type { ApiResponse, PaginatedData } from '@/core/types'
import { FINANCE_LOAD_ALL_PER_PAGE } from '../constants'

/** 防呆：避免後端回傳異常 total 造成無限迴圈 */
const MAX_PAGES = 100

/**
 * 「載入全部」：後端 per_page 上限 100，超過一頁時依序取完所有頁再合併（C-X03-2）。
 * 呼叫端傳入的 page 會被忽略；第一頁失敗或 result:false 時原樣回傳，讓呼叫端照舊處理。
 */
export async function listAllPages<T, P extends { page?: number; per_page?: number }>(
  fetchPage: (params: P) => Promise<ApiResponse<PaginatedData<T>>>,
  params?: P,
): Promise<ApiResponse<PaginatedData<T>>> {
  const base = { ...params, per_page: FINANCE_LOAD_ALL_PER_PAGE } as P
  const first = await fetchPage({ ...base, page: 1 })
  if (!first.result || !first.data) return first

  const items = [...first.data.items]
  let page = 1
  while (items.length < first.data.total && page < MAX_PAGES) {
    page += 1
    const next = await fetchPage({ ...base, page })
    if (!next.result || !next.data) return next
    if (next.data.items.length === 0) break
    items.push(...next.data.items)
  }
  return {
    ...first,
    data: { ...first.data, items, page: 1, per_page: items.length, total_pages: 1 },
  }
}
