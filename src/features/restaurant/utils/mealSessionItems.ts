import type { MealSessionItemRead, MealSessionRead } from '../types'
import { getMealSessionActions, type MealSessionActions } from './mealSessionActions'

/** 發布檢查：已刪除的 Menu Item 不算開放新增（fatkai-api#21 規則 8） */
export const hasOpenItem = (items: MealSessionItemRead[]): boolean =>
  items.some((item) => item.is_open_for_new && !item.menu_item.is_deleted)

/** 份數下限與移除條件看「已售＋有效保留」（fatkai-api#22 規則 9） */
export const capacityMin = (item: MealSessionItemRead): number =>
  Math.max(1, item.sold_qty + item.reserved_qty)

export const canRemove = (item: MealSessionItemRead): boolean =>
  item.sold_qty === 0 && item.reserved_qty === 0

export const isAtLimit = (items: MealSessionItemRead[]): boolean => items.length >= 50

export const addedMenuItemIds = (items: MealSessionItemRead[]): Set<number> =>
  new Set(items.map((item) => item.menu_item.id))

export function parseMealSessionId(value: string | string[] | undefined): number | null {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

export interface MealSessionItemActions extends MealSessionActions {
  publishHint: string
}

export function getMealSessionItemActions(
  session: MealSessionRead,
  items: MealSessionItemRead[],
  nowMs: number,
): MealSessionItemActions {
  const actions = getMealSessionActions(session, nowMs)
  return {
    ...actions,
    publishDisabled: actions.publishDisabled || !hasOpenItem(items),
    publishHint: actions.publishDisabled
      ? '請先延後收單截止'
      : !hasOpenItem(items)
        ? '至少要有一道開放新增的菜色才能發布'
        : '',
  }
}
