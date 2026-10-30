import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTraineeWorkoutLogs, type UseTraineeWorkoutLogsReturn } from './useTraineeWorkoutLogs'
import type { ApiResponse, PaginatedData } from '@/core/types'
import type { TraineeWorkoutSession } from '../types'

const mocks = vi.hoisted(() => ({ list: vi.fn(), error: vi.fn() }))

vi.mock('../api', () => ({ traineeWorkoutLogAPI: { list: mocks.list } }))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: vi.fn() }))

function mountLogs(relationshipId: number): {
  state: UseTraineeWorkoutLogsReturn
  unmount: () => void
} {
  let captured: UseTraineeWorkoutLogsReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useTraineeWorkoutLogs(relationshipId)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useTraineeWorkoutLogs did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useTraineeWorkoutLogs', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-10-06T04:00:00Z'))
    vi.clearAllMocks()
    mocks.list.mockResolvedValue({ result: true, data: { items: [], total: 0, total_pages: 1 } })
  })

  afterEach(() => vi.useRealTimers())

  it('以關係 id 載入，學員 id 不由前端傳入', async () => {
    const { unmount } = mountLogs(8)
    await flushPromises()
    expect(mocks.list).toHaveBeenCalledTimes(1)
    expect(mocks.list).toHaveBeenCalledWith(
      8,
      expect.objectContaining({
        page: 1,
        per_page: 100,
        start_date: '2026-10-05',
        end_date: '2026-10-11',
      }),
    )
    unmount()
  })

  it('自訂日期沿用目前區間；全年查詢保留分頁，搜尋回到第一頁', async () => {
    const { state, unmount } = mountLogs(8)
    await flushPromises()

    state.viewMode.value = 'custom'
    await flushPromises()
    expect(state.dateRange.value).toEqual({ start: '2026-10-05', end: '2026-10-11' })

    state.queryParams.page = 3
    state.handleDateRangeUpdate({ start: '2026-01-01', end: '2026-12-31' })
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith(
      8,
      expect.objectContaining({
        page: 1,
        per_page: 10,
        start_date: '2026-01-01',
        end_date: '2026-12-31',
      }),
    )

    state.changePage(2)
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith(
      8,
      expect.objectContaining({
        page: 2,
        per_page: 10,
        start_date: '2026-01-01',
        end_date: '2026-12-31',
      }),
    )
    state.queryParams.keyword = '腿'
    state.handleSearch()
    await flushPromises()
    expect(state.queryParams.page).toBe(1)
    expect(state.queryParams.start_date).toBe('2026-01-01')
    expect(state.queryParams.keyword).toBe('腿')
    unmount()
  })

  it('切月與跨年切週各查詢一次；切回週模式保留日期與關鍵字', async () => {
    vi.setSystemTime(new Date('2026-01-31T04:00:00Z'))
    const { state, unmount } = mountLogs(8)
    await flushPromises()
    mocks.list.mockClear()

    state.queryParams.page = 3
    state.viewMode.value = 'month'
    await flushPromises()
    expect(mocks.list).toHaveBeenCalledTimes(1)
    expect(state.dateRange.value).toEqual({ start: '2026-01-01', end: '2026-01-31' })
    expect(state.queryParams.page).toBe(1)

    state.navigateDate(1)
    await flushPromises()
    expect(state.dateRange.value).toEqual({ start: '2026-02-01', end: '2026-02-28' })
    state.navigateDate(-1)
    await flushPromises()
    expect(state.dateRange.value).toEqual({ start: '2026-01-01', end: '2026-01-31' })

    state.viewMode.value = 'week'
    await flushPromises()
    expect(state.dateRange.value).toEqual({ start: '2025-12-29', end: '2026-01-04' })
    state.navigateDate(-1)
    await flushPromises()
    expect(state.dateRange.value).toEqual({ start: '2025-12-22', end: '2025-12-28' })

    state.viewMode.value = 'custom'
    await flushPromises()
    const callsBeforeNavigate = mocks.list.mock.calls.length
    state.navigateDate(1)
    await flushPromises()
    expect(mocks.list).toHaveBeenCalledTimes(callsBeforeNavigate)

    state.queryParams.keyword = '胸'
    state.queryParams.page = 2
    mocks.list.mockClear()
    state.viewMode.value = 'week'
    await flushPromises()
    expect(mocks.list).toHaveBeenCalledTimes(1)
    expect(state.dateRange.value).toEqual({ start: '2025-12-22', end: '2025-12-28' })
    expect(state.queryParams.keyword).toBe('胸')
    expect(state.queryParams.page).toBe(1)
    unmount()
  })

  it('以台北曆日分組，跨午夜的紀錄仍落在 API 對應日期', async () => {
    mocks.list.mockResolvedValue({
      result: true,
      data: {
        items: [
          { id: 1, start_time: '2026-10-05T15:30:00Z' },
          { id: 2, start_time: '2026-10-05T16:30:00Z' },
          { id: 3, start_time: '2026-10-06T01:00:00Z' },
        ],
        total: 30,
      },
    })
    const { state, unmount } = mountLogs(8)
    await flushPromises()
    expect(state.logDays.value.map((day) => [day.date, day.logs.map((log) => log.id)])).toEqual([
      ['2026-10-06', [2, 3]],
      ['2026-10-05', [1]],
    ])
    expect(state.total.value).toBe(30)
    unmount()
  })

  it('週／月讀取後續頁，月曆不遺漏第 100 筆之後的紀錄', async () => {
    mocks.list.mockImplementation((_id: number, params: { page: number }) =>
      Promise.resolve({
        result: true,
        data: {
          items: Array.from({ length: params.page === 1 ? 100 : 20 }, (_, index) => ({
            id: (params.page - 1) * 100 + index,
            start_time: '2026-10-06T01:00:00Z',
          })),
          total: 120,
          total_pages: 2,
        },
      }),
    )
    const { state, unmount } = mountLogs(8)
    await flushPromises()
    expect(mocks.list).toHaveBeenCalledTimes(2)
    expect(mocks.list).toHaveBeenLastCalledWith(
      8,
      expect.objectContaining({ page: 2, per_page: 100 }),
    )
    expect(state.list.value).toHaveLength(120)
    expect(state.logDays.value[0]?.logs).toHaveLength(120)
    expect(state.isRangeIncomplete.value).toBe(false)
    unmount()
  })

  it('區間載入達 500 筆會標示不完整，自訂範圍仍只查單頁', async () => {
    mocks.list.mockImplementation((_id: number, params: { page: number; per_page: number }) =>
      Promise.resolve({
        result: true,
        data: {
          items: Array.from({ length: params.per_page }, (_, index) => ({
            id: (params.page - 1) * params.per_page + index,
            start_time: '2026-10-06T01:00:00Z',
          })),
          total: 600,
          total_pages: Math.ceil(600 / params.per_page),
        },
      }),
    )
    const { state, unmount } = mountLogs(8)
    await flushPromises()
    expect(mocks.list).toHaveBeenCalledTimes(5)
    expect(state.list.value).toHaveLength(500)
    expect(state.isRangeIncomplete.value).toBe(true)

    mocks.list.mockClear()
    state.viewMode.value = 'custom'
    await flushPromises()
    expect(mocks.list).toHaveBeenCalledTimes(1)
    expect(state.list.value).toHaveLength(10)
    expect(state.isRangeIncomplete.value).toBe(false)
    unmount()
  })

  it('快速切換區間時，舊請求不再讀下一頁或覆蓋新區間', async () => {
    let resolveOld:
      | ((response: ApiResponse<PaginatedData<TraineeWorkoutSession>>) => void)
      | undefined
    const oldRequest = new Promise<ApiResponse<PaginatedData<TraineeWorkoutSession>>>((resolve) => {
      resolveOld = resolve
    })
    mocks.list.mockResolvedValue({ result: true, data: { items: [], total: 0, total_pages: 1 } })
    mocks.list.mockReturnValueOnce(oldRequest)
    const { state, unmount } = mountLogs(8)
    state.viewMode.value = 'month'
    await flushPromises()
    expect(state.dateRange.value).toEqual({ start: '2026-10-01', end: '2026-10-31' })
    if (!resolveOld) throw new Error('舊請求尚未建立')
    resolveOld({
      result: true,
      data: { items: [], total: 100, page: 1, per_page: 100, total_pages: 2 },
    })
    await flushPromises()
    expect(mocks.list).toHaveBeenCalledTimes(2)
    expect(state.list.value).toEqual([])
    expect(state.total.value).toBe(0)
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it('月檢視載入途中卸載元件，不跳出「載入失敗」假錯誤', async () => {
    let resolveOld:
      | ((response: ApiResponse<PaginatedData<TraineeWorkoutSession>>) => void)
      | undefined
    mocks.list.mockReturnValueOnce(
      new Promise<ApiResponse<PaginatedData<TraineeWorkoutSession>>>((resolve) => {
        resolveOld = resolve
      }),
    )
    const { state, unmount } = mountLogs(8)
    await flushPromises()
    expect(state.isLoading.value).toBe(true)

    unmount()
    if (!resolveOld) throw new Error('請求尚未建立')
    resolveOld({
      result: true,
      data: { items: [], total: 100, page: 1, per_page: 100, total_pages: 2 },
    })
    await flushPromises()

    expect(mocks.error).not.toHaveBeenCalled()
  })
})
