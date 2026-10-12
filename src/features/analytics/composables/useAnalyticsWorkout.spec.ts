import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import type { ApiResponse } from '@/core/types'
import { SystemModuleCode } from '@/core/types'
import type {
  AnalyticsWorkoutDashboardResponse,
  AnalyticsWorkoutFilterMetadataResponse,
} from '../types'
import {
  createApiResponse,
  createDeferred,
  createWorkoutDashboard,
  createWorkoutMetadata,
  createWorkoutSet,
} from '../test/fixtures'
import { useAnalyticsWorkout, type UseAnalyticsWorkoutReturn } from './useAnalyticsWorkout'

const mocks = vi.hoisted(() => ({
  getWorkoutDashboard: vi.fn(),
  getWorkoutFiltersMetadata: vi.fn(),
  hasModule: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  warning: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  // 這份測試檔專測「已同步」讀取路徑；本機分支另有獨立 describe 覆蓋。
  shouldUseLocalMirror: { value: false },
}))

vi.mock('../api', () => ({
  analyticsAPI: {
    getWorkoutDashboard: mocks.getWorkoutDashboard,
    getWorkoutFiltersMetadata: mocks.getWorkoutFiltersMetadata,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    hasModule: mocks.hasModule,
  }),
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

interface MountedAnalyticsWorkout {
  state: UseAnalyticsWorkoutReturn
  unmount: () => void
}

function mountAnalyticsWorkout(): MountedAnalyticsWorkout {
  let captured: UseAnalyticsWorkoutReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useAnalyticsWorkout()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Analytics workout composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useAnalyticsWorkout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.shouldUseLocalMirror.value = false
    mocks.hasModule.mockReturnValue(true)
    mocks.getWorkoutFiltersMetadata.mockResolvedValue(createApiResponse(createWorkoutMetadata()))
    mocks.getWorkoutDashboard.mockResolvedValue(createApiResponse(createWorkoutDashboard()))
  })

  it('只有開通 WORKOUT_LOG 才在掛載時依序載入 metadata 與 dashboard', async () => {
    mocks.hasModule.mockReturnValue(false)
    const denied = mountAnalyticsWorkout()
    await flushPromises()

    expect(mocks.hasModule).toHaveBeenCalledWith(SystemModuleCode.WORKOUT_LOG)
    expect(mocks.getWorkoutFiltersMetadata).not.toHaveBeenCalled()
    expect(mocks.getWorkoutDashboard).not.toHaveBeenCalled()
    denied.unmount()

    mocks.hasModule.mockReturnValue(true)
    const allowed = mountAnalyticsWorkout()
    await flushPromises()

    expect(mocks.getWorkoutFiltersMetadata).toHaveBeenCalledTimes(1)
    expect(mocks.getWorkoutDashboard).toHaveBeenCalledTimes(1)
    expect(allowed.state.metadata.value).toEqual(createWorkoutMetadata())
    expect(allowed.state.dashboard.value).toEqual(createWorkoutDashboard())
    allowed.unmount()
  })

  it('套用篩選只傳有效正重量門檻，取消動作時同步清掉門檻', async () => {
    mocks.hasModule.mockReturnValue(false)
    const { state, unmount } = mountAnalyticsWorkout()
    state.updateFilters({
      startDate: '2026-07-01',
      endDate: '2026-07-31',
      sessionTitles: ['Push Day'],
      exerciseParts: ['胸'],
      exerciseIds: [7, 8, 9],
    })
    state.applyMinWeightThresholds({
      7: 60,
      8: 0,
      9: Number.NaN,
      999: 100,
    })

    await state.applyFilters()

    expect(mocks.getWorkoutFiltersMetadata).toHaveBeenCalledWith({
      start_date: '2026-07-01',
      end_date: '2026-07-31',
    })
    expect(mocks.getWorkoutDashboard).toHaveBeenCalledWith({
      start_date: '2026-07-01',
      end_date: '2026-07-31',
      session_titles: ['Push Day'],
      exercise_parts: ['胸'],
      exercise_ids: [7, 8, 9],
      min_weight_thresholds: { 7: 60 },
    })

    state.updateFilters({ exerciseIds: [8] })
    expect(state.minWeightThresholds.value).toEqual({ 8: 0 })
    unmount()
  })

  it('dashboard 衍生摘要、日期排序、set 排序與趨勢模式', async () => {
    const dashboard = createWorkoutDashboard({
      parts_progress: [
        {
          part_name: null,
          exercises: [
            {
              exercise_id: 7,
              exercise_name: '臥推',
              daily_records: [
                {
                  record_date: '2026-07-02',
                  max_weight: Number.NaN,
                  total_volume: 2000,
                  avg_weight: 80,
                  total_sets: 2,
                  sets: [
                    createWorkoutSet({
                      set_id: 2,
                      session_id: 2,
                      session_start_time: '2026-07-02T11:00:00Z',
                      set_order: 2,
                    }),
                    createWorkoutSet({
                      set_id: 1,
                      session_id: 1,
                      session_start_time: '2026-07-02T10:00:00Z',
                      set_order: 1,
                    }),
                  ],
                },
                {
                  record_date: '2026-07-01',
                  max_weight: 80,
                  total_volume: 1800,
                  avg_weight: 75,
                  total_sets: 3,
                  sets: [],
                },
              ],
            },
          ],
        },
      ],
    })
    mocks.hasModule.mockReturnValue(false)
    mocks.getWorkoutDashboard.mockResolvedValueOnce(createApiResponse(dashboard))
    const { state, unmount } = mountAnalyticsWorkout()

    await state.fetchDashboard()
    await flushPromises()

    expect(state.hasDashboardData.value).toBe(true)
    expect(state.summary.value).toEqual({
      totalParts: 1,
      totalExercises: 1,
      totalRecords: 2,
    })
    expect(state.tableRows.value).toHaveLength(2)
    expect(state.exerciseTrendGroups.value[0]?.records.map((row) => row.record_date)).toEqual([
      '2026-07-01',
      '2026-07-02',
    ])
    expect(state.exerciseTrendCharts.value[0]?.series[0]?.data).toEqual([80, null])
    expect(
      state.summaryPartGroups.value[0]?.exercises[0]?.dailyRecords[1]?.sets.map(
        (set) => set.set_id,
      ),
    ).toEqual([1, 2])
    expect(state.selectedSummaryKey.value).toBe('未分類::7')
    expect(state.activeSummaryExerciseItem.value?.label).toBe('未分類｜臥推')

    state.trendMetricMode.value = 'volume'
    expect(state.activeSummaryTrendChart.value?.series.map((series) => series.name)).toEqual([
      '總容量',
    ])
    expect(state.trendYAxisTitle.value).toBe('總容量')
    unmount()
  })

  it('metadata 成功但 dashboard 失敗時保留可用篩選資料並只清 dashboard', async () => {
    mocks.hasModule.mockReturnValue(false)
    const dashboardError = new Error('Dashboard failed')
    mocks.getWorkoutDashboard.mockRejectedValueOnce(dashboardError)
    const { state, unmount } = mountAnalyticsWorkout()

    await state.applyFilters()

    expect(state.metadata.value).toEqual(createWorkoutMetadata())
    expect(state.dashboard.value).toBeNull()
    expect(state.hasError.value).toBe(true)
    expect(state.isLoading.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      dashboardError,
      '載入健身分析資料失敗，請稍後再試',
    )
    unmount()
  })

  it('metadata 與 dashboard 回 result:false 時清空並顯示錯誤（AN-OPT-01）', async () => {
    mocks.hasModule.mockReturnValue(false)
    mocks.getWorkoutFiltersMetadata.mockResolvedValueOnce({
      result: false,
      message: '後端拒絕',
      data: null,
    })
    mocks.getWorkoutDashboard.mockResolvedValueOnce({
      result: false,
      message: '後端拒絕',
      data: null,
    })
    const { state, unmount } = mountAnalyticsWorkout()

    await state.applyFilters()

    expect(state.metadata.value).toBeNull()
    expect(state.dashboard.value).toBeNull()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: '後端拒絕' }),
      '載入篩選資料失敗，請稍後再試',
    )
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: '後端拒絕' }),
      '載入健身分析資料失敗，請稍後再試',
    )
    unmount()
  })

  it('較晚完成的舊 metadata 與 dashboard 都不得覆蓋最新資料', async () => {
    const firstMetadata = createDeferred<ApiResponse<AnalyticsWorkoutFilterMetadataResponse>>()
    const secondMetadata = createDeferred<ApiResponse<AnalyticsWorkoutFilterMetadataResponse>>()
    const firstDashboard = createDeferred<ApiResponse<AnalyticsWorkoutDashboardResponse>>()
    const secondDashboard = createDeferred<ApiResponse<AnalyticsWorkoutDashboardResponse>>()
    mocks.getWorkoutFiltersMetadata
      .mockReturnValueOnce(firstMetadata.promise)
      .mockReturnValueOnce(secondMetadata.promise)
    mocks.getWorkoutDashboard
      .mockReturnValueOnce(firstDashboard.promise)
      .mockReturnValueOnce(secondDashboard.promise)
    mocks.hasModule.mockReturnValue(false)
    const { state, unmount } = mountAnalyticsWorkout()

    const metadataRequest1 = state.fetchMetadata()
    const metadataRequest2 = state.fetchMetadata()
    const dashboardRequest1 = state.fetchDashboard()
    const dashboardRequest2 = state.fetchDashboard()
    const latestMetadata = createWorkoutMetadata({ session_titles: ['Latest'] })
    const latestDashboard = createWorkoutDashboard({ end_date: '2026-07-30' })
    secondMetadata.resolve(createApiResponse(latestMetadata))
    secondDashboard.resolve(createApiResponse(latestDashboard))
    await Promise.all([metadataRequest2, dashboardRequest2])
    firstMetadata.resolve(createApiResponse(createWorkoutMetadata({ session_titles: ['Stale'] })))
    firstDashboard.resolve(createApiResponse(createWorkoutDashboard({ end_date: '2026-06-30' })))
    await Promise.all([metadataRequest1, dashboardRequest1])

    expect(state.metadata.value).toEqual(latestMetadata)
    expect(state.dashboard.value).toEqual(latestDashboard)
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it('超長區間阻擋兩種查詢且只由共用 helper 顯示 warning', async () => {
    mocks.hasModule.mockReturnValue(false)
    const { state, unmount } = mountAnalyticsWorkout()
    state.filters.value = {
      ...state.filters.value,
      startDate: '2025-01-01',
      endDate: '2026-01-01',
    }

    await state.applyFilters()

    expect(mocks.getWorkoutFiltersMetadata).not.toHaveBeenCalled()
    expect(mocks.getWorkoutDashboard).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenCalledTimes(2)
    expect(state.isLoading.value).toBe(false)
    unmount()
  })
})

describe('useAnalyticsWorkout（本機優先分支：shouldUseLocalMirror = true）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.workoutSessionMirror.clear()
    await offlineDb.exerciseCatalogMirror.clear()
    mocks.shouldUseLocalMirror.value = true
    mocks.hasModule.mockReturnValue(true)
  })

  it('掛載時讀本地鏡像計算 metadata／dashboard，不呼叫線上 API', async () => {
    await offlineDb.workoutSessionMirror.put({
      clientUuid: 'session-1',
      serverId: 1,
      title: '腿部訓練',
      note: null,
      startTime: '2026-07-15T04:00:00Z',
      endTime: '2026-07-15T05:00:00Z',
      sets: [
        {
          exerciseServerId: 3,
          exerciseClientUuid: null,
          exerciseName: '深蹲',
          exercisePart: '腿',
          weight: 60,
          reps: 8,
          rpe: 8,
          restSeconds: 90,
        },
      ],
      syncStatus: 'synced',
    })
    const { state, unmount } = mountAnalyticsWorkout()
    state.updateFilters({ startDate: '2026-07-01', endDate: '2026-07-31' })

    await state.applyFilters()

    expect(mocks.getWorkoutFiltersMetadata).not.toHaveBeenCalled()
    expect(mocks.getWorkoutDashboard).not.toHaveBeenCalled()
    expect(state.metadata.value?.session_titles).toEqual(['腿部訓練'])
    expect(state.dashboard.value?.parts_progress[0]?.exercises[0]?.exercise_id).toBe(3)
    expect(
      state.dashboard.value?.parts_progress[0]?.exercises[0]?.daily_records[0]?.total_volume,
    ).toBe(480)
    unmount()
  })

  it('篩選套用在本機計算上：min_weight_thresholds 生效', async () => {
    await offlineDb.workoutSessionMirror.put({
      clientUuid: 'session-1',
      serverId: 1,
      title: '腿部訓練',
      note: null,
      startTime: '2026-07-15T04:00:00Z',
      endTime: '2026-07-15T05:00:00Z',
      sets: [
        {
          exerciseServerId: 3,
          exerciseClientUuid: null,
          exerciseName: '深蹲',
          exercisePart: '腿',
          weight: 40,
          reps: 8,
          rpe: 8,
          restSeconds: 90,
        },
      ],
      syncStatus: 'synced',
    })
    const { state, unmount } = mountAnalyticsWorkout()
    state.updateFilters({
      startDate: '2026-07-01',
      endDate: '2026-07-31',
      exerciseIds: [3],
    })
    state.applyMinWeightThresholds({ 3: 60 })

    await state.applyFilters()

    expect(state.dashboard.value?.parts_progress).toEqual([])
    unmount()
  })
})
