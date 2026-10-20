import { beforeEach, describe, expect, it, vi } from 'vitest'
import { foodRecommendationAPI } from './index'

const mocks = vi.hoisted(() => ({ post: vi.fn() }))

vi.mock('@/core/http/request', () => ({ default: { post: mocks.post } }))

describe('foodRecommendationAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('recommend 以 POST 送出請求內容', () => {
    const body = { templates: [{ slots: [{}] }], bundle_count: 5, pool_size: 20 }
    void foodRecommendationAPI.recommend(body)
    expect(mocks.post).toHaveBeenCalledWith('/v1/food-recommendations', body)
  })
})
