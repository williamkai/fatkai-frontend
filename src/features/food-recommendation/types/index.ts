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

/** 參與範圍換算的四個營養素，鍵名同後端 `NutrientRanges` */
export type RangeNutrient = 'calories' | 'protein' | 'fat' | 'carbohydrates'

/** Range Mode：達標＝兩端界限、不超過＝只有上限、不限制＝兩端皆省略 */
export type RangeMode = 'target' | 'cap' | 'none'

/** 達標模式的容許值：`percent` 為剩餘量的比例（0.2＝20%），`absolute` 為與剩餘量相差的絕對量（g） */
export interface RangeTolerance {
  unit: 'percent' | 'absolute'
  below: number
  above: number
}

/** 某營養素的預設 Range Mode 與容許值 */
export interface RangeDefault {
  mode: RangeMode
  tolerance: RangeTolerance
}

/** 範圍區單一營養素的可編輯狀態；`null` 代表該端留空（不設界限） */
export interface RangeInput {
  mode: RangeMode
  min: number | null
  max: number | null
}

export type RangeInputs = Record<RangeNutrient, RangeInput>

/** 四個營養素的剩餘量；`null` 代表沒有目標資料 */
export type RemainingAmounts = Record<RangeNutrient, number | null>
