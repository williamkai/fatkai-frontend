import { beforeEach, describe, expect, it, vi } from 'vitest'

import { mealSessionItem } from '../test/mealSessionFixtures'
import { adminMealSessionItemAPI } from './index'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }))
vi.mock('@/core/http/request', () => ({ default: mocks }))
beforeEach(() => vi.clearAllMocks())

describe('adminMealSessionItemAPI', () => {
  it('完整列表回傳陣列；新增、修改與移除使用餐次內的路徑與 payload', async () => {
    mocks.get.mockResolvedValueOnce({ result: true, data: [mealSessionItem] })
    await expect(adminMealSessionItemAPI.list(18)).resolves.toEqual({
      result: true,
      data: [mealSessionItem],
    })
    await adminMealSessionItemAPI.add(18, { menu_item_id: 7, capacity: 30 })
    await adminMealSessionItemAPI.update(18, 31, { capacity: 40, is_open_for_new: false })
    await adminMealSessionItemAPI.remove(18, 31)
    expect(mocks.get).toHaveBeenCalledExactlyOnceWith('/v1/admin/restaurant/sessions/18/items/')
    expect(mocks.post).toHaveBeenCalledExactlyOnceWith('/v1/admin/restaurant/sessions/18/items/', {
      menu_item_id: 7,
      capacity: 30,
    })
    expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(
      '/v1/admin/restaurant/sessions/18/items/31',
      { capacity: 40, is_open_for_new: false },
    )
    expect(mocks.delete).toHaveBeenCalledExactlyOnceWith(
      '/v1/admin/restaurant/sessions/18/items/31',
    )
  })
})
