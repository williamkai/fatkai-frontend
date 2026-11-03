import { describe, expect, it } from 'vitest'

import { mealSession, mealSessionItem } from '../test/mealSessionFixtures'
import {
  addedMenuItemIds,
  canRemove,
  capacityMin,
  getMealSessionItemActions,
  hasOpenItem,
  isAtLimit,
  parseMealSessionId,
} from './mealSessionItems'

describe('餐次備料量規則', () => {
  it('從完整列表判斷開放新增、50 道上限與已加入的菜色', () => {
    expect(hasOpenItem([])).toBe(false)
    expect(hasOpenItem([{ ...mealSessionItem, is_open_for_new: false }])).toBe(false)
    expect(hasOpenItem([mealSessionItem])).toBe(true)
    const deletedOpenItem = {
      ...mealSessionItem,
      menu_item: { ...mealSessionItem.menu_item, is_deleted: true },
    }
    expect(hasOpenItem([deletedOpenItem])).toBe(false)
    expect(hasOpenItem([deletedOpenItem, { ...mealSessionItem, is_open_for_new: false }])).toBe(
      false,
    )
    expect(hasOpenItem([deletedOpenItem, mealSessionItem])).toBe(true)
    expect(isAtLimit(Array.from({ length: 49 }, () => mealSessionItem))).toBe(false)
    expect(isAtLimit(Array.from({ length: 50 }, () => mealSessionItem))).toBe(true)
    expect(isAtLimit(Array.from({ length: 51 }, () => mealSessionItem))).toBe(true)
    expect(addedMenuItemIds([mealSessionItem])).toEqual(new Set([7]))
    expect(addedMenuItemIds([])).toEqual(new Set())
  })

  it('份數下限為 max(1, 已售＋有效保留)，已售與保留都為 0 才能移除', () => {
    expect(capacityMin(mealSessionItem)).toBe(1)
    expect(capacityMin({ ...mealSessionItem, sold_qty: 5 })).toBe(5)
    expect(capacityMin({ ...mealSessionItem, reserved_qty: 3 })).toBe(3)
    expect(capacityMin({ ...mealSessionItem, sold_qty: 2, reserved_qty: 3 })).toBe(5)
    expect(canRemove(mealSessionItem)).toBe(true)
    expect(canRemove({ ...mealSessionItem, sold_qty: 1 })).toBe(false)
    expect(canRemove({ ...mealSessionItem, reserved_qty: 1 })).toBe(false)
  })

  it.each(['draft', 'closed'] as const)(
    '%s 的發布／重開須有開放菜色；截止提示優先（J9）',
    (status) => {
      const now = Date.parse('2026-11-02T02:00:00Z')
      const session = { ...mealSession, status }
      expect(getMealSessionItemActions(session, [], now)).toMatchObject({
        publish: true,
        publishDisabled: true,
        publishHint: '至少要有一道開放新增的菜色才能發布',
      })
      expect(getMealSessionItemActions(session, [mealSessionItem], now)).toMatchObject({
        publishDisabled: false,
        publishHint: '',
      })
      expect(
        getMealSessionItemActions(session, [], Date.parse(mealSession.order_cutoff_at)).publishHint,
      ).toBe('請先延後收單截止')
    },
  )

  it.each(['0', '-1', '1.5', '1e3', 'x', '', ' 1', '9007199254740992', undefined, ['1']])(
    '拒絕無效餐次 id %s',
    (value) => expect(parseMealSessionId(value)).toBeNull(),
  )
  it('餐次 id 解析為正整數', () => expect(parseMealSessionId('18')).toBe(18))
})
