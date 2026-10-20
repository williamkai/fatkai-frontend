import type { FoodOptionItem, FoodVendor } from '@/features/food-library/types'
import type { FilterSelection, RecommendationFilters, VendorChannelGroup } from '../types'

/** 把畫面上的勾選轉成後端 `filters`；全部為空時回傳 undefined（請求不帶 filters） */
export function buildFilters(selection: FilterSelection): RecommendationFilters | undefined {
  const filters: RecommendationFilters = {}
  if (selection.excludeAllergens.length > 0) filters.exclude_allergens = selection.excludeAllergens
  if (selection.vendorIds.length > 0) filters.vendor_ids = selection.vendorIds
  if (selection.channels.length > 0) filters.channels = selection.channels
  if (selection.excludeCategoryIds.length > 0)
    filters.exclude_category_ids = selection.excludeCategoryIds
  return Object.keys(filters).length > 0 ? filters : undefined
}

/** 勾選／取消；已達 `limit` 時不再新增，取消不受限 */
export function toggleLimited<T>(current: T[], value: T, checked: boolean, limit: number): T[] {
  const others = current.filter((item) => item !== value)
  if (!checked) return others
  if (current.includes(value)) return current
  if (current.length >= limit) return current
  return [...others, value]
}

/** Vendor 依 Channel 分組：通路依選項順序、未知通路殿後，組內依 `sort_order` */
export function groupVendorsByChannel(
  vendors: ReadonlyArray<Pick<FoodVendor, 'id' | 'name' | 'channel' | 'sort_order'>>,
  channelOptions: ReadonlyArray<FoodOptionItem>,
): VendorChannelGroup[] {
  const labelOf = new Map(channelOptions.map((option) => [option.value, option.label]))
  const order = channelOptions.map((option) => option.value)
  const channels = [...new Set(vendors.map((vendor) => vendor.channel))]
  channels.sort((a, b) => {
    const ia = order.indexOf(a)
    const ib = order.indexOf(b)
    return (ia === -1 ? order.length : ia) - (ib === -1 ? order.length : ib)
  })
  return channels.map((channel) => ({
    channel,
    label: labelOf.get(channel) ?? channel,
    vendors: vendors
      .filter((vendor) => vendor.channel === channel)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map(({ id, name }) => ({ id, name })),
  }))
}
