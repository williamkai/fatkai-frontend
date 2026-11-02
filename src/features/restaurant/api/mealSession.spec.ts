import { beforeEach, describe, expect, it, vi } from 'vitest'

import { mealSessionForm } from '../test/mealSessionFixtures'
import { toMealSessionCreate } from '../utils/mealSessionForm'
import { adminMealSessionAPI } from './index'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }))
vi.mock('@/core/http/request', () => ({ default: mocks }))

beforeEach(() => vi.clearAllMocks())

describe('adminMealSessionAPI', () => {
  it('列表、單筆、新增、PATCH 與刪除使用契約路徑與 payload', async () => {
    const params = { page: 2, per_page: 20 }
    const payload = toMealSessionCreate(mealSessionForm)
    await adminMealSessionAPI.list(params)
    await adminMealSessionAPI.getById(18)
    await adminMealSessionAPI.create(payload)
    await adminMealSessionAPI.update(18, { meal_type: 'dinner' })
    await adminMealSessionAPI.delete(18)
    expect(mocks.get.mock.calls).toEqual([
      ['/v1/admin/restaurant/sessions/', { params }],
      ['/v1/admin/restaurant/sessions/18'],
    ])
    expect(mocks.post).toHaveBeenCalledExactlyOnceWith('/v1/admin/restaurant/sessions/', payload)
    expect(mocks.patch).toHaveBeenCalledExactlyOnceWith('/v1/admin/restaurant/sessions/18', {
      meal_type: 'dinner',
    })
    expect(mocks.delete).toHaveBeenCalledExactlyOnceWith('/v1/admin/restaurant/sessions/18')
  })

  it.each(['publish', 'close', 'cancel'] as const)('%s POST 沒有 request body', async (action) => {
    await adminMealSessionAPI[action](18)
    expect(mocks.post).toHaveBeenCalledExactlyOnceWith(`/v1/admin/restaurant/sessions/18/${action}`)
  })
})
