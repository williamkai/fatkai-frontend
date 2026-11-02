import type { MealSessionStatus, MealType } from '../types'

export const MEAL_SESSION_PAGE_SIZE = 20

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '點心',
}

export const MEAL_SESSION_STATUS_LABELS: Record<MealSessionStatus, string> = {
  draft: '草稿',
  published: '已發布',
  closed: '已收單',
  cancelled: '已取消',
}

export const MEAL_TYPE_OPTIONS = Object.entries(MEAL_TYPE_LABELS).map(([value, label]) => ({
  value: value as MealType,
  label,
}))

export const MEAL_SESSION_STATUS_OPTIONS = Object.entries(MEAL_SESSION_STATUS_LABELS).map(
  ([value, label]) => ({ value: value as MealSessionStatus, label }),
)
