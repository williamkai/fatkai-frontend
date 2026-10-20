import type { FoodRecommendationRequest } from '../types'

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
