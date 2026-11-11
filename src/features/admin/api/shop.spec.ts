import { beforeEach, describe, expect, it, vi } from 'vitest'

import { adminShopCategoryAPI } from './shop'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({ default: mocks }))

describe('admin shop APIs', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('商品分類 CRUD 對應 /v1/admin/shop/categories/', () => {
    adminShopCategoryAPI.list()
    adminShopCategoryAPI.create({ name: '冷凍食品' })
    adminShopCategoryAPI.update(2, { is_active: false })
    adminShopCategoryAPI.delete(2)

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/shop/categories/')
    expect(mocks.post).toHaveBeenCalledWith('/v1/admin/shop/categories/', { name: '冷凍食品' })
    expect(mocks.patch).toHaveBeenCalledWith('/v1/admin/shop/categories/2', { is_active: false })
    expect(mocks.delete).toHaveBeenCalledWith('/v1/admin/shop/categories/2')
  })
})
