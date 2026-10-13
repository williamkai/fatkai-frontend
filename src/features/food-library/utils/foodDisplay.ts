import { resolveApiUrl } from '@/core/utils/url'
import type { FoodItem } from '../types'

export const DEFAULT_FOOD_ICON = '/images/library/healthy-food.png'

/** 有上傳／外部圖片就解析成可用網址，否則退回預設食物圖示。 */
export function foodDisplayIcon(imageUrl: string | null | undefined): string {
  return imageUrl ? resolveApiUrl(imageUrl) : DEFAULT_FOOD_ICON
}

/** `<img @error>` 用：外部圖片失效時改顯示預設圖示；預設圖也失敗時不再重試，避免無限觸發。 */
export function fallbackToDefaultFoodIcon(event: Event): void {
  const img = event.target as HTMLImageElement | null
  if (!img || img.getAttribute('src') === DEFAULT_FOOD_ICON) return
  img.src = DEFAULT_FOOD_ICON
}

/**
 * 來源顯示文字：以後端算好的 `source_label` 為準，不自己組。
 * 只有尚未推上伺服器的本機草稿沒有 source_label，退回「廠商名稱｜品牌」讓離線建立的資料也看得到來源。
 */
export function foodSourceText(food: Pick<FoodItem, 'source_label' | 'vendors' | 'brand'>): string {
  if (food.source_label) return food.source_label
  const vendorNames = (food.vendors ?? []).map((vendor) => vendor.name).join('、')
  return [vendorNames, food.brand].filter(Boolean).join('｜')
}

export type AllergenDisplay =
  | { kind: 'unknown' }
  | { kind: 'none' }
  | { kind: 'list'; labels: string[] }

/**
 * 過敏原三態：`null` 是「未知」，絕不能顯示成無過敏原或安全；`[]` 才是「來源標示沒有」。
 * 對不到中文標籤的代碼（options 尚未載入、或後端新增代碼）退回代碼本身，避免整筆被吞掉。
 */
export function describeAllergens(
  allergens: string[] | null | undefined,
  labels: Readonly<Record<string, string>>,
): AllergenDisplay {
  // 缺值（前端先於後端上線、舊快取）與 null 同樣視為未知，絕不能落到「沒有」或「安全」
  if (allergens == null) return { kind: 'unknown' }
  if (allergens.length === 0) return { kind: 'none' }
  return { kind: 'list', labels: allergens.map((code) => labels[code] ?? code) }
}
