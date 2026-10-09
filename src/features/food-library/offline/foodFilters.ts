/**
 * 食物庫離線篩選，與後端 `GET /v1/food-items/` 的 vendor_id／channel／category_id 參數行為一致。
 * Fork 在建立當下複製了來源的廠商，所以 Public 與 Fork 一視同仁，不需特別處理。
 */
import type { FoodCatalogMirrorRecord } from './types'

export interface FoodLocalFilterQuery {
  vendor_id?: number
  channel?: string
  category_id?: number
}

/** vendorId → 通路類型代碼，來自本地廠商清單；清單裡沒有（例如已停用）的廠商無法判斷通路 */
export type VendorChannelMap = ReadonlyMap<number, string>

export function matchesFoodFilters(
  record: FoodCatalogMirrorRecord,
  query: FoodLocalFilterQuery,
  channelByVendorId: VendorChannelMap,
): boolean {
  const vendors = record.vendors ?? []
  if (query.vendor_id != null && !vendors.some((vendor) => vendor.id === query.vendor_id)) {
    return false
  }
  if (
    query.channel &&
    !vendors.some((vendor) => channelByVendorId.get(vendor.id) === query.channel)
  ) {
    return false
  }
  if (query.category_id != null && (record.categoryId ?? null) !== query.category_id) {
    return false
  }
  return true
}
