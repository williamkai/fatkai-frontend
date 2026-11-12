import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  adminShopCategoryAPI,
  adminShopOrderAPI,
  adminShopProductAPI,
  adminShopShippingMethodAPI,
} from './shop'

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

  it('訂單查詢帶分頁與三個篩選；明細、出貨、完成保留完整的不透明編號', () => {
    const number = 'AB12CD34EF56GH78JK'
    const params = {
      page: 2,
      per_page: 20,
      status: 'paid' as const,
      fulfilment_status: 'unfulfilled' as const,
      order_number: 'AB12',
    }
    adminShopOrderAPI.list(params)
    adminShopOrderAPI.get(number)
    adminShopOrderAPI.ship(number, { tracking_number: 'TW123' })
    adminShopOrderAPI.complete(number)
    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/shop/orders/', { params })
    expect(mocks.get).toHaveBeenCalledWith(`/v1/admin/shop/orders/${number}`)
    expect(mocks.post).toHaveBeenCalledWith(`/v1/admin/shop/orders/${number}/ship`, {
      tracking_number: 'TW123',
    })
    expect(mocks.post).toHaveBeenCalledWith(`/v1/admin/shop/orders/${number}/complete`)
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

  it('貨運方式 CRUD 不分頁，PATCH 保留明確的 null 以清除品牌與免運門檻', () => {
    const payload = {
      name: '冷凍宅配',
      kind: 'home_delivery' as const,
      store_brand: null,
      fee: 150,
      free_shipping_threshold: 1200,
      sort_order: 2,
      is_active: true,
    }
    const update = {
      kind: 'home_delivery' as const,
      store_brand: null,
      free_shipping_threshold: null,
    }
    adminShopShippingMethodAPI.list()
    adminShopShippingMethodAPI.create(payload)
    adminShopShippingMethodAPI.update(8, update)
    adminShopShippingMethodAPI.delete(8)

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/shop/shipping-methods/')
    expect(mocks.post).toHaveBeenCalledWith('/v1/admin/shop/shipping-methods/', payload)
    expect(mocks.patch).toHaveBeenCalledWith('/v1/admin/shop/shipping-methods/8', update)
    expect(mocks.delete).toHaveBeenCalledWith('/v1/admin/shop/shipping-methods/8')
  })
})
