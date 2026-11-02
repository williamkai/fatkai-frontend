import { describe, expect, it } from 'vitest'

import { mealSession } from '../test/mealSessionFixtures'
import type { MealSessionStatus } from '../types'
import { getMealSessionActions } from './mealSessionActions'

describe('mealSessionActions（H7、H9～H11、H14、H15）', () => {
  it.each<[MealSessionStatus, boolean, string, boolean, boolean, boolean, boolean, boolean]>([
    ['draft', false, '草稿', true, true, false, false, true],
    ['draft', true, '草稿・已過截止', true, true, false, false, true],
    ['published', false, '接單中', true, false, true, true, false],
    ['published', true, '已截止', true, false, false, true, false],
    ['closed', false, '已收單', true, true, false, true, false],
    ['closed', true, '已收單', true, true, false, true, false],
    ['cancelled', false, '已取消', false, false, false, false, false],
    ['cancelled', true, '已取消', false, false, false, false, false],
  ])('%s cutoffPassed=%s', (status, passed, badge, edit, publish, close, cancel, remove) => {
    const cutoffMs = Date.parse(mealSession.order_cutoff_at)
    const actions = getMealSessionActions(
      { ...mealSession, status, is_accepting_orders: status === 'published' && !passed },
      cutoffMs + (passed ? 0 : -1),
    )
    expect(actions).toMatchObject({
      badge,
      edit,
      publish,
      close,
      cancel,
      delete: remove,
      publishDisabled: passed,
    })
    expect(actions.publishLabel).toBe(status === 'closed' ? '重新開放' : '發布')
  })

  it('伺服器已判定停止接單時，不再顯示接單中或收單（H16）', () => {
    expect(
      getMealSessionActions(
        { ...mealSession, status: 'published' },
        Date.parse(mealSession.order_cutoff_at) - 1,
      ),
    ).toMatchObject({ badge: '已截止', close: false })
  })
})
