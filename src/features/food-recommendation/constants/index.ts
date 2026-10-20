import type { FoodRecommendationRequest, RangeDefault, RangeMode, RangeNutrient } from '../types'

/**
 * 骨架頁用的固定預設範圍：只買 1 樣與兩樣搭配，熱量與蛋白質設範圍。
 * 範圍、搭配方式與篩選改由使用者調整的部分屬後續切片。
 */
export const DEFAULT_RECOMMENDATION_REQUEST: FoodRecommendationRequest = {
  nutrient_ranges: {
    calories: { min: 400, max: 700 },
    protein: { min: 20, max: 40 },
  },
  templates: [{ slots: [{}] }, { slots: [{}, {}] }],
  bundle_count: 5,
  pool_size: 20,
}

/** known-design §44 規定的固定文案 */
export const AVAILABILITY_NOTICE = '推薦來自商品資料庫，實際販售情況以門市為準'
export const DISCLAIMER_NOTICE = '營養資訊僅供參考，不構成醫療或營養建議'

/** 範圍區的營養素順序與顯示名稱 */
export const RANGE_NUTRIENTS: ReadonlyArray<{
  key: RangeNutrient
  label: string
  unit: string
}> = [
  { key: 'calories', label: '熱量', unit: 'kcal' },
  { key: 'protein', label: '蛋白質', unit: 'g' },
  { key: 'fat', label: '脂肪', unit: 'g' },
  { key: 'carbohydrates', label: '碳水', unit: 'g' },
]

/** Range Mode 預設：熱量達標 ±20%、蛋白質達標 −5g／+20g、脂肪與碳水不超過 */
export const RANGE_DEFAULTS: Record<RangeNutrient, RangeDefault> = {
  calories: { mode: 'target', tolerance: { unit: 'percent', below: 0.2, above: 0.2 } },
  protein: { mode: 'target', tolerance: { unit: 'absolute', below: 5, above: 20 } },
  fat: { mode: 'cap', tolerance: { unit: 'absolute', below: 0, above: 0 } },
  carbohydrates: { mode: 'cap', tolerance: { unit: 'absolute', below: 0, above: 0 } },
}

export const RANGE_MODE_LABELS: Record<RangeMode, string> = {
  target: '達標',
  cap: '不超過',
  none: '不限制',
}
