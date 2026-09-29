import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pushSubscriptionAPI } from './index'

const mocks = vi.hoisted(() => ({
  delete: vi.fn(),
  get: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: { delete: mocks.delete, get: mocks.get, post: mocks.post },
}))

describe('pushSubscriptionAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('unsubscribe 以 JSON body 送出 endpoint，不放進 query', () => {
    pushSubscriptionAPI.unsubscribe('https://push.example/abc')
    expect(mocks.delete).toHaveBeenCalledWith('/v1/notifications/subscriptions', {
      data: { endpoint: 'https://push.example/abc' },
    })
  })
})
