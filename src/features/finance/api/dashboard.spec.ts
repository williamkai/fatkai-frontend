import { describe, expect, it, vi } from 'vitest'
import { financeDashboardAPI } from './dashboard'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: {
    get: mocks.get,
  },
}))

describe('financeDashboardAPI', () => {
  it('取得聚合儀表板 endpoint', () => {
    financeDashboardAPI.get()

    expect(mocks.get).toHaveBeenCalledWith('/v1/finance/dashboard/')
  })
})
