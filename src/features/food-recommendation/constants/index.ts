import type {
  FoodRecommendationRequest,
  RangeDefault,
  RangeMode,
  RangeNutrient,
  TemplatePresetDefinition,
} from '../types'

/**
 * 每個食物最多建議買幾包（後端上限 3）。後端只在買 1 包湊不滿組數時才會建議多包，
 * 因此預設送出上限即可，不必讓使用者另外設定。
 */
export const MAX_PURCHASE_QUANTITY = 3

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
  max_quantity: MAX_PURCHASE_QUANTITY,
}

/** 推薦黑名單一次批次新增或移除的上限，對齊後端 `RECOMMEND_BLOCKLIST_BATCH_MAX` */
export const BLOCKLIST_BATCH_MAX = 50

/** 推薦黑名單頁每頁筆數 */
export const BLOCKLIST_PAGE_SIZE = 20

/** 「新增黑名單」頁搜尋食物的每頁筆數 */
export const BLOCKLIST_SEARCH_PAGE_SIZE = 12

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

const STAPLE_CODES = ['main_meal', 'rice_roll', 'bread_sandwich', 'hot_food']
const SIDE_CODES = ['side_dish', 'egg', 'fresh_salad']
const BEVERAGE_CODES = ['beverage', 'dairy']

/** 搭配方式的預設選項；以 Category `code`（穩定）定義，執行時才解析成 `id` */
export const TEMPLATE_PRESETS: ReadonlyArray<TemplatePresetDefinition> = [
  { key: 'single', label: '只買 1 樣', slots: [[]] },
  { key: 'staple_beverage', label: '主食＋飲料', slots: [STAPLE_CODES, BEVERAGE_CODES] },
  {
    key: 'staple_side_beverage',
    label: '主食＋小菜＋飲料',
    slots: [STAPLE_CODES, SIDE_CODES, BEVERAGE_CODES],
  },
]

/** 預設勾選的搭配方式 */
export const DEFAULT_TEMPLATE_KEYS: ReadonlyArray<string> = ['single', 'staple_beverage']

/** 後端 `templates` 一次最多 3 個 */
export const MAX_SELECTED_TEMPLATES = 3

/** 後端 `filters` 各清單（Vendor、Channel、Category）一次最多 10 個；過敏原不受此限 */
export const MAX_FILTER_ITEMS = 10

/** Selection 數量以「包」為單位：步進 0.5、範圍 0.5～5 */
export const SELECTION_QUANTITY_STEP = 0.5
export const SELECTION_QUANTITY_MIN = 0.5
export const SELECTION_QUANTITY_MAX = 5

/** 歷史堆疊最多保存的批數，超過丟最舊的 */
export const MAX_HISTORY_ENTRIES = 10

/** 搜尋超過此時間補「搜尋條件較多，請稍候」 */
export const SLOW_SEARCH_HINT_MS = 3000

/** 推薦請求的單次 timeout（request 預設 10 秒不夠，搜尋條件多時較久） */
export const RECOMMEND_TIMEOUT_MS = 20000

/** 429 後搜尋與換一批的冷卻秒數 */
export const RATE_LIMIT_COOLDOWN_SECONDS = 15
