import type { components } from '@/core/types/generated/openapi'

/** 請求與回應型別由後端 OpenAPI 自動產生（`npm run gen:api-types`），後端欄位異動時型別檢查會直接報錯 */
type Schemas = components['schemas']

export type FoodRecommendationRequest = Schemas['FoodRecommendationRequest']
export type FoodRecommendationResult = Schemas['FoodRecommendationResult']
export type RecommendationBundle = Schemas['RecommendationBundle']
export type RecommendationPool = Schemas['RecommendationPool']
export type RecommendationFoodCard = Schemas['RecommendationFoodCard']
export type NutrientAmounts = Schemas['NutrientAmounts']

export type BlocklistItem = Schemas['BlocklistItemRead']
export type BlocklistBatchResult = Schemas['BlocklistBatchResult']

/** 黑名單列表查詢參數；`page` 必填，供 useBaseList 的分頁使用 */
export interface BlocklistQueryParams {
  page: number
  per_page: number
}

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

/** Template 預設選項的定義：每個 Slot 以 Food Category `code` 群組表示，空陣列代表該位置不限分類 */
export interface TemplatePresetDefinition {
  key: string
  label: string
  slots: ReadonlyArray<ReadonlyArray<string>>
}

/** 已解析成 Category `id`、可直接送後端的預設選項 */
export interface ResolvedTemplatePreset {
  key: string
  label: string
  template: Schemas['BundleTemplate']
}

export type RecommendationFilters = Schemas['RecommendationFilters']
export type Allergen = Schemas['Allergen']
export type VendorChannel = Schemas['VendorChannel']

/** 篩選區的勾選狀態；過敏原、Category 為排除，Vendor、Channel 為只包含 */
export interface FilterSelection {
  excludeAllergens: Allergen[]
  vendorIds: number[]
  channels: VendorChannel[]
  excludeCategoryIds: number[]
}

/** Vendor 選單的一個 Channel 分組 */
export interface VendorChannelGroup {
  channel: string
  label: string
  vendors: Array<{ id: number; name: string }>
}

/** Selection 的一列：存食物卡快照（換批不受影響）與包數 */
export interface SelectionItem {
  card: RecommendationFoodCard
  quantity: number
}

/** 營養素相對 Nutrient Range 的狀態：不足、在範圍內、超標、未設範圍 */
export type NutrientStatus = 'below' | 'within' | 'above' | 'unset'

export interface NutrientSummary {
  total: number
  status: NutrientStatus
  /** 有範圍才有：「還差 8g」、「超出 8g」、「在範圍內」；未設範圍為 null */
  gapText: string | null
}

export interface SelectionRowSummary {
  foodId: number
  quantity: number
  subtotal: NutrientAmounts
}

export interface SelectionSummary {
  rows: SelectionRowSummary[]
  totals: NutrientAmounts
  nutrients: Record<RangeNutrient, NutrientSummary>
}

/** 歷史堆疊的一批：產生結果的請求與回應；`seed` 在 result 內，僅隨項目保存 */
export interface HistoryEntry {
  request: FoodRecommendationRequest
  result: FoodRecommendationResult
}

/** 推薦歷史堆疊：`index` 指向目前顯示的批次，空堆疊為 -1 */
export interface RecommendationHistory {
  entries: HistoryEntry[]
  index: number
}

export type FoodRecommendationPreferences = Schemas['FoodRecommendationPreferences']
export type FoodRecommendationPreferencesPatch = Schemas['FoodRecommendationPreferencesPatch']

/** 四個營養素的預設 Range Mode 與容許值（內建預設，或被「我的預設」覆蓋後的結果） */
export type RangeDefaults = Record<RangeNutrient, RangeDefault>
