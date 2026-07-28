import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiResponse } from '@/core/types'
import type { EnergyBalanceInsightsResponse } from '../types'
import {
  createApiResponse,
  createDeferred,
  createEnergyBalanceInsightsResponse,
  createInsightsDaily,
} from '../test/fixtures'
import { useAnalyticsInsights } from './useAnalyticsInsights'

const mocks = vi.hoisted(() => ({
  getEnergyBalanceInsights: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  analyticsAPI: {
    getEnergyBalanceInsights: mocks.getEnergyBalanceInsights,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    warning: mocks.warning,
  },
}))

describe('useAnalyticsInsights', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getEnergyBalanceInsights.mockResolvedValue(
      createApiResponse(createEnergyBalanceInsightsResponse()),
    )
  })

  it('成功查詢後正規化舊後端省略的 projection_extension 並建立衍生狀態', async () => {
    const payload = createEnergyBalanceInsightsResponse({
      daily: [
        createInsightsDaily({ target_date: '2026-07-01', consumed_source: null }),
        createInsightsDaily({ target_date: '2026-07-02', consumed_source: 'imputed' }),
      ],
      goal_progress: {
        ...createEnergyBalanceInsightsResponse().goal_progress!,
        projection_extension: undefined,
      },
    })
    mocks.getEnergyBalanceInsights.mockResolvedValueOnce(createApiResponse(payload))
    const state = useAnalyticsInsights()
    state.filters.value = {
      startDate: '2026-07-01',
      endDate: '2026-07-31',
    }

    await state.fetchData()

    expect(mocks.getEnergyBalanceInsights).toHaveBeenCalledWith({
      start_date: '2026-07-01',
      end_date: '2026-07-31',
    })
    expect(state.data.value?.goal_progress?.projection_extension).toEqual([])
    expect(state.appliedQuery.value).toEqual({
      startDate: '2026-07-01',
      endDate: '2026-07-31',
    })
    expect(state.dietGapRanges.value).toEqual([{ start: '2026-07-01', end: '2026-07-02', days: 2 }])
    expect(state.verdictMessage.value).toContain('方向正確')
    expect(state.canShowEnergyChart.value).toBe(true)
    expect(state.canShowWeightChart.value).toBe(true)
    expect(state.hasData.value).toBe(true)
    expect(state.hasFetched.value).toBe(true)
  })

  it('空的 weight 或 adjusted energy 會關閉對應圖表', async () => {
    mocks.getEnergyBalanceInsights.mockResolvedValueOnce(
      createApiResponse(
        createEnergyBalanceInsightsResponse({
          weight: null,
          energy: {
            recorded: null,
            adjusted: null,
          },
          daily: [],
        }),
      ),
    )
    const state = useAnalyticsInsights()

    await state.fetchData()

    expect(state.canShowEnergyChart.value).toBe(false)
    expect(state.canShowWeightChart.value).toBe(false)
    expect(state.hasData.value).toBe(false)
  })

  it('草稿日期變更標示 pending，超長區間則不送 API', async () => {
    const state = useAnalyticsInsights()
    await state.fetchData()
    state.updateFilters({ endDate: '2026-07-30' })
    expect(state.hasPendingFilterChange.value).toBe(true)

    mocks.getEnergyBalanceInsights.mockClear()
    state.filters.value = { startDate: '2025-01-01', endDate: '2026-01-01' }
    await state.fetchData()

    expect(mocks.getEnergyBalanceInsights).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenCalledTimes(1)
  })

  it('失敗時清除舊資料與 applied query，並完成 loading 狀態', async () => {
    const state = useAnalyticsInsights()
    await state.fetchData()
    const error = new Error('Insights failed')
    mocks.getEnergyBalanceInsights.mockRejectedValueOnce(error)

    await state.fetchData()

    expect(state.data.value).toBeNull()
    expect(state.appliedQuery.value).toBeNull()
    expect(state.isLoading.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      error,
      '載入綜合分析資料失敗，請稍後再試',
    )
  })

  it('較晚完成的舊回應不得覆蓋最新 query 與資料', async () => {
    const first = createDeferred<ApiResponse<EnergyBalanceInsightsResponse>>()
    const second = createDeferred<ApiResponse<EnergyBalanceInsightsResponse>>()
    mocks.getEnergyBalanceInsights
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    const state = useAnalyticsInsights()

    state.filters.value = { startDate: '2026-06-01', endDate: '2026-06-30' }
    const firstRequest = state.fetchData()
    state.filters.value = { startDate: '2026-07-01', endDate: '2026-07-31' }
    const secondRequest = state.fetchData()
    const latest = createEnergyBalanceInsightsResponse()
    second.resolve(createApiResponse(latest))
    await secondRequest
    first.resolve(
      createApiResponse(
        createEnergyBalanceInsightsResponse({
          meta: {
            ...latest.meta,
            query_start_date: '2026-06-01',
            query_end_date: '2026-06-30',
          },
        }),
      ),
    )
    await firstRequest

    expect(state.appliedQuery.value).toEqual({
      startDate: '2026-07-01',
      endDate: '2026-07-31',
    })
    expect(state.isLoading.value).toBe(false)
  })
})
