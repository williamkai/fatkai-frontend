import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import type { ApiResponse } from '@/core/types'
import type { DietAnalyticsResponse } from '../types'
import {
  createApiResponse,
  createDeferred,
  createDietAnalyticsResponse,
  createDietDaily,
} from '../test/fixtures'
import { useAnalyticsDiet } from './useAnalyticsDiet'

const mocks = vi.hoisted(() => ({
  getDietAnalytics: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  warning: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  // 這份測試檔專測「已同步」讀取路徑；本機分支另有獨立 describe 覆蓋。
  shouldUseLocalMirror: { value: false },
}))

vi.mock('../api', () => ({
  analyticsAPI: {
    getDietAnalytics: mocks.getDietAnalytics,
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

vi.mock('@/offline/mode/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({ shouldReadLocalMirror: mocks.shouldUseLocalMirror }),
}))

describe('useAnalyticsDiet', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.shouldUseLocalMirror.value = false
    mocks.getDietAnalytics.mockResolvedValue(createApiResponse(createDietAnalyticsResponse()))
  })

  it('成功查詢後採用後端實際區間，建立月份、bucket 與每日衍生資料', async () => {
    const response = createDietAnalyticsResponse({
      meta: {
        start_date: '2025-12-20',
        end_date: '2026-01-10',
        calendar_day_count: 22,
        logged_day_count: 2,
        log_coverage_ratio: 2 / 22,
      },
      daily: [
        createDietDaily({ target_date: '2025-12-31' }),
        createDietDaily({ target_date: '2026-01-01' }),
      ],
      by_month: [
        {
          ...createDietAnalyticsResponse().by_month[0]!,
          year: 2025,
          month: 12,
        },
        {
          ...createDietAnalyticsResponse().by_month[0]!,
          year: 2026,
          month: 1,
        },
      ],
    })
    mocks.getDietAnalytics.mockResolvedValueOnce(createApiResponse(response))
    const state = useAnalyticsDiet()
    state.filters.value = {
      startDate: '2025-12-20',
      endDate: '2026-01-10',
    }

    await state.fetchData()

    expect(mocks.getDietAnalytics).toHaveBeenCalledWith({
      start_date: '2025-12-20',
      end_date: '2026-01-10',
    })
    expect(state.data.value).toEqual(response)
    expect(state.appliedQuery.value).toEqual({
      startDate: '2025-12-20',
      endDate: '2026-01-10',
    })
    expect(state.monthsInRange.value.map((month) => month.key)).toEqual(['2025-12', '2026-1'])
    expect(state.querySpansMultipleYears.value).toBe(true)
    expect(state.hasData.value).toBe(true)
    expect(state.hasFetched.value).toBe(true)
    expect(state.monthBucketMap.value.get('2026-1')?.month).toBe(1)

    state.selectMonth(2026, 1)
    expect(state.dailyForSelectedMonth.value.map((row) => row.target_date)).toEqual(['2026-01-01'])
    state.selectMonth(2026, 1)
    expect(state.selectedMonth.value).toBeNull()
  })

  it('篩選只更新草稿，成功查詢前保留 applied query 並標示 pending', async () => {
    const state = useAnalyticsDiet()
    await state.fetchData()

    state.updateFilters({ endDate: '2026-07-30' })

    expect(state.hasPendingFilterChange.value).toBe(true)
    expect(state.appliedQuery.value).toEqual({
      startDate: '2026-07-01',
      endDate: '2026-07-31',
    })
    state.clearMonth()
    expect(state.selectedMonth.value).toBeNull()
  })

  it('超過上限時不送 API，也不把尚未查詢誤標為已完成', async () => {
    const state = useAnalyticsDiet()
    state.filters.value = {
      startDate: '2025-01-01',
      endDate: '2026-01-01',
    }

    await state.fetchData()

    expect(mocks.getDietAnalytics).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenCalledTimes(1)
    expect(state.hasFetched.value).toBe(false)
    expect(state.isLoading.value).toBe(false)
  })

  it('查詢失敗會清掉舊分析區間並交由共用錯誤提示', async () => {
    const state = useAnalyticsDiet()
    await state.fetchData()
    const error = new Error('Diet analytics failed')
    mocks.getDietAnalytics.mockRejectedValueOnce(error)

    await state.fetchData()

    expect(state.data.value).toBeNull()
    expect(state.appliedQuery.value).toBeNull()
    expect(state.hasFetched.value).toBe(true)
    expect(state.isLoading.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      error,
      '載入飲食分析資料失敗，請稍後再試',
    )
  })

  it('API 回 result:false 時清掉舊資料並顯示錯誤，不默默沿用上一次結果（AN-OPT-01）', async () => {
    const state = useAnalyticsDiet()
    await state.fetchData()
    mocks.getDietAnalytics.mockResolvedValueOnce({ result: false, message: '後端拒絕', data: null })

    await state.fetchData()

    expect(state.data.value).toBeNull()
    expect(state.appliedQuery.value).toBeNull()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: '後端拒絕' }),
      '載入飲食分析資料失敗，請稍後再試',
    )
  })

  it('較晚完成的舊請求不得覆蓋最新資料或顯示過期錯誤', async () => {
    const first = createDeferred<ApiResponse<DietAnalyticsResponse>>()
    const second = createDeferred<ApiResponse<DietAnalyticsResponse>>()
    mocks.getDietAnalytics.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const state = useAnalyticsDiet()

    state.filters.value = { startDate: '2026-06-01', endDate: '2026-06-30' }
    const firstRequest = state.fetchData()
    state.filters.value = { startDate: '2026-07-01', endDate: '2026-07-31' }
    const secondRequest = state.fetchData()
    const latest = createDietAnalyticsResponse()
    second.resolve(createApiResponse(latest))
    await secondRequest
    first.reject(new Error('Late stale failure'))
    await firstRequest

    expect(state.data.value).toEqual(latest)
    expect(state.appliedQuery.value?.endDate).toBe('2026-07-31')
    expect(state.isLoading.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
  })
})

describe('useAnalyticsDiet（本機優先分支：shouldUseLocalMirror = true）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.dietLogMirror.clear()
    mocks.shouldUseLocalMirror.value = true
  })

  it('讀取本地鏡像計算分析結果，不呼叫線上 API', async () => {
    await offlineDb.dietLogMirror.put({
      clientUuid: 'log-1',
      serverId: 1,
      recordAt: '2026-07-05T04:00:00Z',
      mealType: 'breakfast',
      servingCount: 1,
      foodServerId: 3,
      foodClientUuid: null,
      snapshotFoodName: '雞胸肉',
      snapshotBrand: null,
      snapshotUnit: '份',
      loggedCalories: 165,
      loggedProtein: 31,
      loggedFat: 3.6,
      loggedCarbs: 0,
      loggedSodium: 74,
      syncStatus: 'synced',
    })
    const state = useAnalyticsDiet()
    state.filters.value = { startDate: '2026-07-01', endDate: '2026-07-31' }

    await state.fetchData()

    expect(mocks.getDietAnalytics).not.toHaveBeenCalled()
    expect(state.data.value?.daily).toHaveLength(1)
    expect(state.data.value?.daily[0]?.target_date).toBe('2026-07-05')
    expect(state.appliedQuery.value).toEqual({ startDate: '2026-07-01', endDate: '2026-07-31' })
    expect(state.hasData.value).toBe(true)
    expect(state.hasFetched.value).toBe(true)
  })

  it('沒有任何本地紀錄時 hasData 為 false，但不視為錯誤', async () => {
    const state = useAnalyticsDiet()
    state.filters.value = { startDate: '2026-07-01', endDate: '2026-07-31' }

    await state.fetchData()

    expect(state.hasData.value).toBe(false)
    expect(state.data.value?.meta.calendar_day_count).toBe(31)
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
  })

  it('超過區間上限時本機分支一樣不計算，直接擋在共用 helper', async () => {
    const state = useAnalyticsDiet()
    state.filters.value = { startDate: '2025-01-01', endDate: '2026-01-01' }

    await state.fetchData()

    expect(state.hasFetched.value).toBe(false)
    expect(mocks.warning).toHaveBeenCalledTimes(1)
  })
})
