import { beforeEach, describe, expect, it, vi } from 'vitest'
import { financeReportAPI } from './reports'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: {
    get: mocks.get,
  },
}))

describe('financeReportAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('monthly 傳送年月參數', () => {
    financeReportAPI.getMonthly({ year: 2026, month: 7 })

    expect(mocks.get).toHaveBeenCalledWith('/v1/finance/reports/monthly', {
      params: { year: 2026, month: 7 },
    })
  })

  it('trend 支援指定或省略月份數', () => {
    financeReportAPI.getTrend({ months: 12 })
    financeReportAPI.getTrend()

    expect(mocks.get).toHaveBeenNthCalledWith(1, '/v1/finance/reports/trend', {
      params: { months: 12 },
    })
    expect(mocks.get).toHaveBeenNthCalledWith(2, '/v1/finance/reports/trend', {
      params: undefined,
    })
  })
})
