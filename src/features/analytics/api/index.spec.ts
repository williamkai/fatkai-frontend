import { beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  AnalyticsWorkoutAggregationParams,
  AnalyticsWorkoutFilterMetadataParams,
  DietAnalyticsParams,
  EnergyBalanceInsightsParams,
} from '../types'
import { analyticsAPI } from './index'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: {
    get: mocks.get,
    post: mocks.post,
  },
}))

describe('analyticsAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('取得健身篩選 metadata 時傳送日期區間', () => {
    const params: AnalyticsWorkoutFilterMetadataParams = {
      start_date: '2026-07-01',
      end_date: '2026-07-31',
    }

    analyticsAPI.getWorkoutFiltersMetadata(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/workout-logs/filters/metadata', { params })
  })

  it('以 POST 傳送健身 dashboard 聚合條件', () => {
    const payload: AnalyticsWorkoutAggregationParams = {
      start_date: '2026-07-01',
      end_date: '2026-07-31',
      session_titles: ['Push Day'],
      exercise_parts: ['胸'],
      exercise_ids: [7],
      min_weight_thresholds: { 7: 60 },
    }

    analyticsAPI.getWorkoutDashboard(payload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/workout-logs/dashboard', payload)
  })

  it('取得飲食分析時傳送日期區間', () => {
    const params: DietAnalyticsParams = {
      start_date: '2026-07-01',
      end_date: '2026-07-31',
    }

    analyticsAPI.getDietAnalytics(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/diet-logs/analytics', { params })
  })

  it('取得綜合分析時傳送日期區間', () => {
    const params: EnergyBalanceInsightsParams = {
      start_date: '2026-07-01',
      end_date: '2026-07-31',
    }

    analyticsAPI.getEnergyBalanceInsights(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/insights/energy-balance', { params })
  })
})
