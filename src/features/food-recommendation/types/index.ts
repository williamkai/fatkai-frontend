import type { components } from '@/core/types/generated/openapi'

/** 請求與回應型別由後端 OpenAPI 自動產生（`npm run gen:api-types`），後端欄位異動時型別檢查會直接報錯 */
type Schemas = components['schemas']

export type FoodRecommendationRequest = Schemas['FoodRecommendationRequest']
export type FoodRecommendationResult = Schemas['FoodRecommendationResult']
export type RecommendationBundle = Schemas['RecommendationBundle']
export type RecommendationPool = Schemas['RecommendationPool']
export type RecommendationFoodCard = Schemas['RecommendationFoodCard']
export type NutrientAmounts = Schemas['NutrientAmounts']

/** 同一個 Template 底下、依 slot_index 排序的 Recommendation Pool */
export interface TemplatePools {
  templateIndex: number
  slots: RecommendationPool[]
}
