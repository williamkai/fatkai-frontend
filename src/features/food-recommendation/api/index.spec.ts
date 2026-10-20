import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RECOMMEND_TIMEOUT_MS } from '../constants'
import { foodRecommendationAPI } from './index'

const mocks = vi.hoisted(() => ({ post: vi.fn() }))

vi.mock('@/core/http/request', () => ({ default: { post: mocks.post } }))

describe('foodRecommendationAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('recommend 以 POST 送出請求內容，單次 timeout 20 秒', () => {
    const body = { templates: [{ slots: [{}] }], bundle_count: 5, pool_size: 20 }
    void foodRecommendationAPI.recommend(body)
    expect(mocks.post).toHaveBeenCalledWith('/v1/food-recommendations', body, {
      timeout: RECOMMEND_TIMEOUT_MS,
    })
  })

  it('timeout 為 20 秒', () => {
    expect(RECOMMEND_TIMEOUT_MS).toBe(20000)
  })
})
