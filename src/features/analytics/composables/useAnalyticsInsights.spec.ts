import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import { SystemModuleCode } from '@/core/types'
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
  readProfileSnapshot: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  // 這份測試檔專測「已同步」讀取路徑；本機分支另有獨立 describe 覆蓋，用兩個獨立開關
  // 分別代表 BODY_METRIC／DIET_LOG 兩個模組，因為這個 composable 要求兩者都能讀本地才走本地計算。
  bodyMetricLocal: { value: false },
  dietLogLocal: { value: false },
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

vi.mock('@/offline/mode/useModuleSyncMode', () => ({
  useModuleSyncMode: (code: SystemModuleCode) => ({
    shouldReadLocalMirror:
      code === SystemModuleCode.BODY_METRIC ? mocks.bodyMetricLocal : mocks.dietLogLocal,
  }),
}))

vi.mock('@/offline/storage/profileSnapshotCache', () => ({
  readProfileSnapshot: mocks.readProfileSnapshot,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: { user_uuid: 'u-1' } }),
}))

describe('useAnalyticsInsights', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.bodyMetricLocal.value = false
    mocks.dietLogLocal.value = false
    mocks.readProfileSnapshot.mockResolvedValue(null)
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

  it('API 回 result:false 時清掉舊資料並顯示錯誤（AN-OPT-01）', async () => {
    const state = useAnalyticsInsights()
    await state.fetchData()
    mocks.getEnergyBalanceInsights.mockResolvedValueOnce({
      result: false,
      message: '後端拒絕',
      data: null,
    })

    await state.fetchData()

    expect(state.data.value).toBeNull()
    expect(state.appliedQuery.value).toBeNull()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: '後端拒絕' }),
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

describe('useAnalyticsInsights（本機優先分支：兩個模組都能讀本地時）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.bodyMetricMirror.clear()
    await offlineDb.dietLogMirror.clear()
    mocks.bodyMetricLocal.value = true
    mocks.dietLogLocal.value = true
    mocks.readProfileSnapshot.mockResolvedValue(null)
  })

  it('兩個模組都能讀本地時：讀本地鏡像計算，不呼叫線上 API', async () => {
    await offlineDb.bodyMetricMirror.put({
      clientUuid: 'bm-1',
      serverId: 1,
      recordDate: '2026-07-01',
      weight: 70,
      height: 175,
      bodyFat: null,
      activityLevel: null,
      bmr: 1600,
      tdee: 2200,
      targetCalories: 2000,
      goalType: 'cut',
      calorieOffset: -200,
      syncStatus: 'synced',
    })
    const state = useAnalyticsInsights()
    state.filters.value = { startDate: '2026-07-01', endDate: '2026-07-05' }

    await state.fetchData()

    expect(mocks.getEnergyBalanceInsights).not.toHaveBeenCalled()
    expect(state.data.value?.meta.body_record_count).toBe(1)
    expect(state.data.value?.daily).toHaveLength(5)
    expect(state.appliedQuery.value).toEqual({ startDate: '2026-07-01', endDate: '2026-07-05' })
    expect(state.hasFetched.value).toBe(true)
  })

  it('本機分支也會正規化 goal_progress 的 projection_extension', async () => {
    await offlineDb.bodyMetricMirror.put({
      clientUuid: 'bm-1',
      serverId: 1,
      recordDate: '2026-07-01',
      weight: 70,
      height: 175,
      bodyFat: null,
      activityLevel: null,
      bmr: 1600,
      tdee: 2200,
      targetCalories: 2000,
      goalType: 'cut',
      calorieOffset: -200,
      syncStatus: 'synced',
    })
    mocks.readProfileSnapshot.mockResolvedValue({
      userUuid: 'u-1',
      gender: 'M',
      birthday: '1994-01-01',
      goalType: 'cut',
      calorieOffset: -200,
      proteinRatio: 20,
      fatRatio: 30,
      carbsRatio: 50,
      targetWeightKg: null, // 沒有目標體重，goal_progress 本來就是 null
    })
    const state = useAnalyticsInsights()
    state.filters.value = { startDate: '2026-07-01', endDate: '2026-07-05' }

    await state.fetchData()

    expect(state.data.value?.goal_progress).toBeNull()
  })
})

describe('useAnalyticsInsights（其中一個模組非本地時，仍走 API）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getEnergyBalanceInsights.mockResolvedValue(
      createApiResponse(createEnergyBalanceInsightsResponse()),
    )
  })

  it('BODY_METRIC 本地但 DIET_LOG 非本地：走 API', async () => {
    mocks.bodyMetricLocal.value = true
    mocks.dietLogLocal.value = false
    const state = useAnalyticsInsights()

    await state.fetchData()

    expect(mocks.getEnergyBalanceInsights).toHaveBeenCalledTimes(1)
  })

  it('DIET_LOG 本地但 BODY_METRIC 非本地：走 API', async () => {
    mocks.bodyMetricLocal.value = false
    mocks.dietLogLocal.value = true
    const state = useAnalyticsInsights()

    await state.fetchData()

    expect(mocks.getEnergyBalanceInsights).toHaveBeenCalledTimes(1)
  })
})
