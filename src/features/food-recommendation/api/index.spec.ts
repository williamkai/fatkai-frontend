import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RECOMMEND_TIMEOUT_MS } from '../constants'
import { foodRecommendationAPI, recommendationBlocklistAPI } from './index'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }))

vi.mock('@/core/http/request', () => ({
  default: { get: mocks.get, post: mocks.post, delete: mocks.delete },
}))

describe('foodRecommendationAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('recommend 以 POST 送出請求內容，單次 timeout 20 秒', () => {
    const body = { templates: [{ slots: [{}] }], bundle_count: 5, pool_size: 20, max_quantity: 3 }
    void foodRecommendationAPI.recommend(body)
    expect(mocks.post).toHaveBeenCalledWith('/v1/food-recommendations', body, {
      timeout: RECOMMEND_TIMEOUT_MS,
    })
  })

  it('timeout 為 20 秒', () => {
    expect(RECOMMEND_TIMEOUT_MS).toBe(20000)
  })
})

describe('recommendationBlocklistAPI', () => {
  const url = '/v1/food-recommendations/blocklist'

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 以 GET 帶分頁參數', () => {
    const params = { page: 2, per_page: 20 }
    void recommendationBlocklistAPI.list(params)
    expect(mocks.get).toHaveBeenCalledWith(url, { params })
  })

  it('add 與 remove 各針對單一食物', () => {
    void recommendationBlocklistAPI.add(7)
    void recommendationBlocklistAPI.remove(7)
    expect(mocks.post).toHaveBeenCalledWith(url, { food_item_id: 7 })
    expect(mocks.delete).toHaveBeenCalledWith(`${url}/7`)
  })

  it('addMany 與 removeMany 一次送出整批 ID；批次移除用 POST 而非 DELETE', () => {
    void recommendationBlocklistAPI.addMany([1, 2, 3])
    void recommendationBlocklistAPI.removeMany([1, 2])
    expect(mocks.post).toHaveBeenCalledWith(`${url}/batch`, { food_item_ids: [1, 2, 3] })
    expect(mocks.post).toHaveBeenCalledWith(`${url}/batch-remove`, { food_item_ids: [1, 2] })
    expect(mocks.delete).not.toHaveBeenCalled()
  })
})
