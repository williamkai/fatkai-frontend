import type { LifeGoalStatus, PersonGender } from './types'

/**
 * 內政部 113 年（2024）簡易生命表：國人平均壽命 80.77 歲（男性 77.42、女性 84.30）。
 * 這是「出生時平均餘命」的簡化預設值，不是依目前年齡查表的精確版本（年紀愈大、實際剩餘
 * 年數通常比這個數字高）；使用者可在追蹤對象表單手動覆寫 expected_age 取代這個預設值。
 * 資料來源：https://www.moi.gov.tw/News_Content.aspx?n=4&s=330934
 */
export const TAIWAN_LIFE_EXPECTANCY_DEFAULTS = {
  M: 77,
  F: 84,
  OTHER: 81,
} as const

export function getDefaultExpectedAge(gender: PersonGender | null | undefined): number {
  if (gender === 'M') return TAIWAN_LIFE_EXPECTANCY_DEFAULTS.M
  if (gender === 'F') return TAIWAN_LIFE_EXPECTANCY_DEFAULTS.F
  return TAIWAN_LIFE_EXPECTANCY_DEFAULTS.OTHER
}

export const GENDER_OPTIONS: { value: PersonGender; label: string }[] = [
  { value: 'M', label: '男性' },
  { value: 'F', label: '女性' },
  { value: 'O', label: '其他' },
]

export type LifeCalculatorGranularity = 'week' | 'month' | 'year'

export const GRANULARITY_OPTIONS: { value: LifeCalculatorGranularity; label: string }[] = [
  { value: 'week', label: '週' },
  { value: 'month', label: '月' },
  { value: 'year', label: '年' },
]

// 月/年用平均日數換算即可，這裡是視覺化格子，不需要精確對齊月曆邊界
export const GRANULARITY_DAYS: Record<LifeCalculatorGranularity, number> = {
  week: 7,
  month: 365.25 / 12,
  year: 365.25,
}

/**
 * 格子排版，純視覺調整參數：
 * - rows：整條橫向長條固定幾列（欄數由總格數自動算出，不用手動設定）
 * - cellSize：每格固定邊長（px）
 * - gap：格子間距（px）
 * 填格順序「由上到下、再由左到右」：view 用 grid-auto-flow: column 達成。
 */
export const LIFE_CALCULATOR_GRID_CONFIG: Record<
  LifeCalculatorGranularity,
  { rows: number; cellSize: number; gap: number }
> = {
  week: { rows: 48, cellSize: 5, gap: 1 },
  month: { rows: 12, cellSize: 7, gap: 3 },
  year: { rows: 5, cellSize: 20, gap: 4 },
}

export const LIFE_GOAL_STATUS_OPTIONS: {
  value: LifeGoalStatus
  label: string
  tagType: 'info' | 'warning' | 'success'
}[] = [
  { value: 'not_started', label: '未開始', tagType: 'info' },
  { value: 'in_progress', label: '進行中', tagType: 'warning' },
  { value: 'done', label: '已完成', tagType: 'success' },
]

/** 對齊後端 PostgreSQL int32 的量化欄位上限。 */
export const LIFE_GOAL_QUANTITY_MAX = 2_147_483_647
