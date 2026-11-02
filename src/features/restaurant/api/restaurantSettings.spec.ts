import { beforeEach, describe, expect, it, vi } from 'vitest'

import { restaurantSettings } from '../test/restaurantSettingsFixtures'
import { adminRestaurantSettingsAPI } from './index'

const mocks = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }))
vi.mock('@/core/http/request', () => ({ default: mocks }))
beforeEach(() => vi.clearAllMocks())

describe('adminRestaurantSettingsAPI', () => {
  it('讀取與部分修改使用同一個單一資源路徑，結尾不加斜線', async () => {
    mocks.get.mockResolvedValueOnce({ result: true, data: restaurantSettings })
    await expect(adminRestaurantSettingsAPI.get()).resolves.toEqual({
      result: true,
      data: restaurantSettings,
    })
    await adminRestaurantSettingsAPI.update({ cart_hold_minutes: 30 })
    expect(mocks.get).toHaveBeenCalledExactlyOnceWith('/v1/admin/restaurant/settings')
    expect(mocks.patch).toHaveBeenCalledExactlyOnceWith('/v1/admin/restaurant/settings', {
      cart_hold_minutes: 30,
    })
  })
})
