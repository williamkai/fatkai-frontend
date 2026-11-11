import { beforeEach, describe, expect, it, vi } from 'vitest'

import { adminShopCategoryAPI, adminShopProductAPI } from './shop'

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

  it('商品 CRUD 對應 /v1/admin/shop/products/，清單帶查詢參數', () => {
    const params = { page: 2, per_page: 10, category_id: 3, is_listed: true }
    const payload = {
      category_id: 3,
      name: '棒球帽',
      description: '',
      is_listed: false,
      variants: [{ name: '藍色', price: 390, is_listed: true }],
      image_file_ids: [7],
    }
    adminShopProductAPI.list(params)
    adminShopProductAPI.create(payload)
    adminShopProductAPI.update(5, { is_listed: true })
    adminShopProductAPI.delete(5)

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/shop/products/', { params })
    expect(mocks.post).toHaveBeenCalledWith('/v1/admin/shop/products/', payload)
    expect(mocks.patch).toHaveBeenCalledWith('/v1/admin/shop/products/5', { is_listed: true })
    expect(mocks.delete).toHaveBeenCalledWith('/v1/admin/shop/products/5')
  })
})
