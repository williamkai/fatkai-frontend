import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import type { BodyMetricMirrorRecord } from '@/features/body-metric/offline/types'
import type { WeightTrendResponse } from '../types'
import { createApiResponse } from '../test/fixtures'
import { useAnalyticsWeightTrend } from './useAnalyticsWeightTrend'

const mocks = vi.hoisted(() => ({
  getWeightTrend: vi.fn(),
  showUnexpectedErrorToast: vi.fn(),
  warning: vi.fn(),
  readProfileSnapshot: vi.fn(),
  bodyMetricLocal: { value: false },
}))

vi.mock('../api', () => ({
  analyticsAPI: { getWeightTrend: mocks.getWeightTrend },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showUnexpectedErrorToast: mocks.showUnexpectedErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: { warning: mocks.warning },
}))

vi.mock('@/offline/mode/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({ shouldReadLocalMirror: mocks.bodyMetricLocal }),
}))

vi.mock('@/offline/storage/profileSnapshotCache', () => ({
  readProfileSnapshot: mocks.readProfileSnapshot,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: { user_uuid: 'u-1' } }),
}))

function createTrendResponse(overrides: Partial<WeightTrendResponse> = {}): WeightTrendResponse {
  return {
    daily: [
      {
        record_date: '2026-07-01',
        weight: 70,
        avg_7d: null,
        low_confidence: true,
        trend: 70,
        deviation: null,
        flag: null,
      },
    ],
    weekly: [],
    current: {
      trend_weight: 70,
      avg_7d: null,
      rate_14d_kg_per_week: null,
      rate_28d_kg_per_week: null,
      rate_pct_per_week: null,
      rate_class: null,
      is_plateau: false,
    },
    goal: null,
    ...overrides,
  }
}

function mirror(recordDate: string, weight: number): BodyMetricMirrorRecord {
  return {
    clientUuid: `uuid-${recordDate}`,
    serverId: 1,
    recordDate,
    weight,
    height: null,
    bodyFat: null,
    activityLevel: null,
    bmr: null,
    tdee: null,
    targetCalories: null,
    goalType: null,
    calorieOffset: null,
    syncStatus: 'synced',
  }
}

describe('useAnalyticsWeightTrend', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.bodyMetricLocal.value = false
    mocks.readProfileSnapshot.mockResolvedValue(null)
    mocks.getWeightTrend.mockResolvedValue(createApiResponse(createTrendResponse()))
    await offlineDb.bodyMetricMirror.clear()
  })

  it('已同步（網頁）走 API 並帶區間參數', async () => {
    const state = useAnalyticsWeightTrend()
    state.filters.value = { startDate: '2026-07-01', endDate: '2026-07-31' }

    await state.fetchData()

    expect(mocks.getWeightTrend).toHaveBeenCalledWith({
      start_date: '2026-07-01',
      end_date: '2026-07-31',
    })
    expect(state.data.value?.current.trend_weight).toBe(70)
    expect(state.hasData.value).toBe(true)
    expect(state.hasFetched.value).toBe(true)
    expect(state.hasPendingFilterChange.value).toBe(false)
  })

  it('本機優先（PWA）由鏡像本機計算，不呼叫 API，目標取自個人檔案快照', async () => {
    mocks.bodyMetricLocal.value = true
    mocks.readProfileSnapshot.mockResolvedValue({ targetWeightKg: 65 })
    await offlineDb.bodyMetricMirror.bulkPut(
      ['2026-07-01', '2026-07-02', '2026-07-03', '2026-07-04'].map((d, i) =>
        mirror(d, 70 - i * 0.1),
      ),
    )
    const state = useAnalyticsWeightTrend()
    state.filters.value = { startDate: '2026-07-01', endDate: '2026-07-04' }

    await state.fetchData()

    expect(mocks.getWeightTrend).not.toHaveBeenCalled()
    expect(state.data.value?.daily).toHaveLength(4)
    expect(state.data.value?.goal?.target).toBe(65)
    expect(state.hasData.value).toBe(true)
  })

  it('區間內沒有任何體重紀錄時 hasData 為 false', async () => {
    mocks.bodyMetricLocal.value = true
    const state = useAnalyticsWeightTrend()
    state.filters.value = { startDate: '2026-07-01', endDate: '2026-07-04' }

    await state.fetchData()

    expect(state.data.value).not.toBeNull()
    expect(state.hasData.value).toBe(false)
  })

  it('API 回 result:false 時清空資料並提示', async () => {
    mocks.getWeightTrend.mockResolvedValueOnce({ result: false, message: 'boom', data: null })
    const state = useAnalyticsWeightTrend()
    state.filters.value = { startDate: '2026-07-01', endDate: '2026-07-31' }

    await state.fetchData()

    expect(state.data.value).toBeNull()
    expect(mocks.showUnexpectedErrorToast).toHaveBeenCalledTimes(1)
  })

  it('本機計算丟出非 AppError 的例外時清空資料並提示，不靜默', async () => {
    mocks.bodyMetricLocal.value = true
    mocks.readProfileSnapshot.mockRejectedValueOnce(new Error('IndexedDB 讀取失敗'))
    const state = useAnalyticsWeightTrend()
    state.filters.value = { startDate: '2026-07-01', endDate: '2026-07-31' }

    await state.fetchData()

    expect(state.data.value).toBeNull()
    expect(mocks.showUnexpectedErrorToast).toHaveBeenCalledTimes(1)
  })

  it('日期變更標示 pending；超長區間不送 API', async () => {
    const state = useAnalyticsWeightTrend()
    state.filters.value = { startDate: '2026-07-01', endDate: '2026-07-31' }
    await state.fetchData()
    state.updateFilters({ endDate: '2026-07-30' })
    expect(state.hasPendingFilterChange.value).toBe(true)

    mocks.getWeightTrend.mockClear()
    state.filters.value = { startDate: '2025-01-01', endDate: '2026-07-01' }
    await state.fetchData()

    expect(mocks.getWeightTrend).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenCalledTimes(1)
  })

  it('快速區間以今日為迄日往前推 N 天（含今日）', async () => {
    const state = useAnalyticsWeightTrend()
    await state.applyPresetDays(30)
    const { startDate, endDate } = state.filters.value
    const span = (Date.parse(endDate) - Date.parse(startDate)) / 86_400_000 + 1
    expect(span).toBe(30)
    expect(mocks.getWeightTrend).toHaveBeenCalledTimes(1)
  })
})
