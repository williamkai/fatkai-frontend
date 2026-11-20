import { beforeEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'
import { shopCategoryAPI, shopProductAPI } from './index'

const mocks = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/core/http/request', () => ({ default: mocks }))

describe('公開 Shop APIs', (): void => {
  beforeEach((): void => {
    vi.clearAllMocks()
  })

  it('分類使用公開、不分頁的 endpoint', (): void => {
    shopCategoryAPI.list()
    expect(mocks.get).toHaveBeenCalledWith('/v1/shop/categories/')
  })

  it('商品列表傳送公開分類與分頁參數', (): void => {
    const params = { category_id: 3, page: 2, per_page: 12 }
    shopProductAPI.list(params)
    expect(mocks.get).toHaveBeenCalledWith('/v1/shop/products/', { params })
  })

  it('商品詳情使用公開 endpoint 並保留回應', async (): Promise<void> => {
    const response = { result: true, data: { id: 5 } }
    mocks.get.mockResolvedValueOnce(response)
    expect(await shopProductAPI.getById(5)).toBe(response)
    expect(mocks.get).toHaveBeenCalledWith('/v1/shop/products/5')
  })

  it('購物車規格使用重複 query key，不使用陣列括號或逗號', async (): Promise<void> => {
    const response = { result: true, data: [] }
    mocks.get.mockResolvedValueOnce(response)
    expect(await shopProductAPI.getVariants([11, 10])).toBe(response)
    expect(mocks.get).toHaveBeenCalledWith('/v1/shop/products/variants', {
      params: { variant_ids: [11, 10] },
      paramsSerializer: { indexes: null },
    })
    expect(
      axios.getUri({
        url: '/v1/shop/products/variants',
        params: { variant_ids: [11, 10] },
        paramsSerializer: { indexes: null },
      }),
    ).toBe('/v1/shop/products/variants?variant_ids=11&variant_ids=10')
  })
})
