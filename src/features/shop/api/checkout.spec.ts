import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  shopCheckoutAPI,
  shopOrderAPI,
  shopShippingAddressAPI,
  shopShippingMethodAPI,
  shopStoreMapAPI,
} from './index'
import {
  createOrderListItem,
  createOrderPage,
  createPayment,
  createResponse,
  createShippingAddress,
} from '../test/fixtures'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }))
vi.mock('@/core/http/request', () => ({ default: mocks }))
beforeEach((): void => {
  vi.clearAllMocks()
})

describe('Shop 結帳 HTTP 契約', (): void => {
  it('發起付款編碼訂單編號且保留完整已簽章回應', async (): Promise<void> => {
    const response = createResponse(createPayment())
    mocks.post.mockResolvedValueOnce(response)
    expect(await shopOrderAPI.startPayment('SH/a?b')).toBe(response)
    expect(mocks.post).toHaveBeenCalledExactlyOnceWith('/v1/shop/orders/SH%2Fa%3Fb/payments')
  })
  it('訂單清單傳遞分頁及狀態，保留後端順序與分頁回應', async (): Promise<void> => {
    const response = createOrderPage([createOrderListItem()], { total: 21, total_pages: 2 })
    mocks.get.mockResolvedValueOnce(response)
    const query = { page: 2, per_page: 20, status: 'paid' as const }
    expect(await shopOrderAPI.list(query)).toBe(response)
    expect(mocks.get).toHaveBeenCalledWith('/v1/shop/orders/', { params: query })
  })
  it('貨運方式與地址使用不分頁清單，傳送種類及品牌篩選', (): void => {
    shopShippingMethodAPI.list()
    expect(mocks.get).toHaveBeenCalledWith('/v1/shop/shipping-methods/')
    shopShippingAddressAPI.list({ kind: 'store_pickup', store_brand: 'family_mart' })
    expect(mocks.get).toHaveBeenCalledWith('/v1/shop/shipping-addresses/', {
      params: { kind: 'store_pickup', store_brand: 'family_mart' },
    })
  })
  it('地址新增、部分更新及刪除保留回應', async (): Promise<void> => {
    const { id, ...data } = createShippingAddress()
    const response = createResponse(createShippingAddress())
    mocks.post.mockResolvedValue(response)
    expect(await shopShippingAddressAPI.create(data)).toBe(response)
    expect(mocks.post).toHaveBeenCalledWith('/v1/shop/shipping-addresses/', data)
    shopShippingAddressAPI.update(id, { recipient_phone: '0987654321' })
    expect(mocks.patch).toHaveBeenCalledWith('/v1/shop/shipping-addresses/2', {
      recipient_phone: '0987654321',
    })
    shopShippingAddressAPI.delete(id)
    expect(mocks.delete).toHaveBeenCalledWith('/v1/shop/shipping-addresses/2')
  })
  it('門市使用 sessions endpoint，token 作為 URL segment 編碼', (): void => {
    shopStoreMapAPI.create('seven_eleven')
    expect(mocks.post).toHaveBeenCalledWith('/v1/shop/store-map/sessions', {
      store_brand: 'seven_eleven',
    })
    shopStoreMapAPI.get('a/b?c')
    expect(mocks.get).toHaveBeenCalledWith('/v1/shop/store-map/sessions/a%2Fb%3Fc')
  })
  it('預覽、建立與取消使用獨立 endpoint，訂單編號保持 opaque', (): void => {
    const data = { items: [{ variant_id: 10, quantity: 2 }], shipping_method_id: 1 }
    shopCheckoutAPI.preview(data)
    expect(mocks.post).toHaveBeenCalledWith('/v1/shop/checkout/preview', data)
    const order = {
      ...data,
      shipping_address_id: 2,
      expected_total: 2780,
      buyer_note: '請小心包裝',
    }
    shopOrderAPI.create(order)
    expect(mocks.post).toHaveBeenCalledWith('/v1/shop/orders/', order)
    shopOrderAPI.get('SHopaque')
    expect(mocks.get).toHaveBeenCalledWith('/v1/shop/orders/SHopaque')
    shopOrderAPI.cancel('SHopaque')
    expect(mocks.post).toHaveBeenCalledWith('/v1/shop/orders/SHopaque/cancel')
  })
})
