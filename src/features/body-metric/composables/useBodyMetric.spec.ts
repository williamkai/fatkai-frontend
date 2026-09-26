import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ActivityLevel } from '@/features/body-metric/types'
import { AppError } from '@/core/http/errors'
import type { BodyMetricItem } from '../types'
import { useBodyMetric, type UseBodyMetricReturn } from './useBodyMetric'

const mocks = vi.hoisted(() => ({
  confirmAndDelete: vi.fn(),
  create: vi.fn(),
  delete: vi.fn(),
  error: vi.fn(),
  fetchPaginatedRange: vi.fn(),
  getLatest: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
  warning: vi.fn(),
  markServerAvailable: vi.fn(),
  markServerUnavailable: vi.fn(),
}))

vi.mock('@/stores/serverAvailability', () => ({
  useServerAvailabilityStore: () => ({
    isServerAvailable: true,
    markServerAvailable: mocks.markServerAvailable,
    markServerUnavailable: mocks.markServerUnavailable,
  }),
}))

vi.mock('../api', () => ({
  bodyMetricAPI: {
    create: mocks.create,
    delete: mocks.delete,
    get_latest: mocks.getLatest,
    list: vi.fn(),
    update: mocks.update,
  },
}))

vi.mock('@/core/utils/paginatedFetch', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/core/utils/paginatedFetch')>()),
  fetchPaginatedRange: mocks.fetchPaginatedRange,
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
    warning: mocks.warning,
  },
}))

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

function createMetric(overrides: Partial<BodyMetricItem> = {}): BodyMetricItem {
  return {
    id: 9,
    client_uuid: 'fixture-uuid-9',
    record_date: '2026-07-25',
    weight: 70,
    height: 175,
    body_fat: 18,
    activity_level: ActivityLevel.MODERATE,
    bmr: 1650,
    tdee: 2500,
    goal_type: 'maintain',
    calorie_offset: 0,
    target_calories: 2500,
    updated_at: '2026-07-25T00:00:00Z',
    ...overrides,
  }
}

interface MountedBodyMetric {
  state: UseBodyMetricReturn
  unmount: () => void
}

function mountBodyMetric(fetchListOnMount = false): MountedBodyMetric {
  let captured: UseBodyMetricReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useBodyMetric({ fetchListOnMount })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Body Metric composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useBodyMetric', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.confirmAndDelete.mockResolvedValue(true)
    mocks.create.mockResolvedValue({ result: true, data: createMetric() })
    mocks.delete.mockResolvedValue({ result: true, data: undefined })
    mocks.fetchPaginatedRange.mockResolvedValue({
      items: [createMetric()],
      total: 1,
      incomplete: false,
    })
    mocks.getLatest.mockResolvedValue({
      result: true,
      data: createMetric(),
    })
    mocks.update.mockResolvedValue({ result: true, data: createMetric() })
  })

  it('只在明確啟用時掛載載入 range，並使用 100／500 契約', async () => {
    const { state, unmount } = mountBodyMetric(true)
    await flushPromises()

    expect(mocks.fetchPaginatedRange).toHaveBeenCalledWith(
      expect.objectContaining({
        maxItems: 500,
        perPage: 100,
        fetchPage: expect.any(Function),
        isStale: expect.any(Function),
      }),
    )
    expect(state.items.value).toEqual([createMetric()])
    expect(state.total.value).toBe(1)
    expect(state.loading.value).toBe(false)
    unmount()
  })

  it('range 超過上限時保留 partial data 並顯示警告', async () => {
    mocks.fetchPaginatedRange.mockResolvedValueOnce({
      items: [createMetric()],
      total: 700,
      incomplete: true,
    })
    const { state, unmount } = mountBodyMetric()

    await state.fetchBodyMetrics()

    expect(state.isRangeIncomplete.value).toBe(true)
    expect(mocks.warning).toHaveBeenCalledWith(
      '此區間超過可載入上限（500），僅顯示部分紀錄，請縮小日期範圍',
    )
    unmount()
  })

  it('較晚完成的舊 range 回應不得覆蓋最新資料', async () => {
    const first = createDeferred<{
      items: BodyMetricItem[]
      total: number
      incomplete: boolean
    }>()
    const second = createDeferred<{
      items: BodyMetricItem[]
      total: number
      incomplete: boolean
    }>()
    mocks.fetchPaginatedRange.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { state, unmount } = mountBodyMetric()

    const firstRequest = state.fetchBodyMetrics()
    state.setDateRange('2026-07-20', '2026-07-26')
    const secondRequest = state.fetchBodyMetrics()
    second.resolve({
      items: [createMetric({ id: 2, record_date: '2026-07-26' })],
      total: 1,
      incomplete: false,
    })
    await secondRequest
    first.resolve({
      items: [createMetric({ id: 1, record_date: '2026-07-19' })],
      total: 1,
      incomplete: false,
    })
    await firstRequest

    expect(state.items.value[0]?.id).toBe(2)
    expect(state.loading.value).toBe(false)
    unmount()
  })

  it('range 載入失敗時清空資料並交由共用 feedback', async () => {
    const error = new Error('Range failed')
    mocks.fetchPaginatedRange.mockRejectedValueOnce(error)
    const { state, unmount } = mountBodyMetric()
    state.items.value = [createMetric()]

    await state.fetchBodyMetrics()

    expect(state.items.value).toEqual([])
    expect(state.total.value).toBe(0)
    expect(state.isRangeIncomplete.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '載入失敗，請稍後再試', {
      silentCodes: ['RES_NOT_FOUND'],
    })
    unmount()
  })

  it('較晚完成的舊 latest 回應不得覆蓋新日期', async () => {
    const first = createDeferred<{ result: true; data: BodyMetricItem }>()
    const second = createDeferred<{ result: true; data: BodyMetricItem }>()
    mocks.getLatest.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { state, unmount } = mountBodyMetric()

    const firstRequest = state.fetchLatestBodyMetric()
    state.queryLatestParams.as_of_date = '2026-07-26'
    const secondRequest = state.fetchLatestBodyMetric()
    second.resolve({
      result: true,
      data: createMetric({ id: 2, record_date: '2026-07-26' }),
    })
    await secondRequest
    first.resolve({
      result: true,
      data: createMetric({ id: 1, record_date: '2026-07-25' }),
    })
    await firstRequest

    expect(state.latestItem.value?.id).toBe(2)
    expect(state.isLatestLoading.value).toBe(false)
    unmount()
  })

  it('新增與更新成功後回傳 API 回應資料，不自動刷新 range；失敗則保留可重試狀態', async () => {
    const createError = new Error('Create failed')
    const { state, unmount } = mountBodyMetric()

    await expect(state.createMetric({ record_date: '2026-07-25', weight: 70 })).resolves.toEqual(
      createMetric(),
    )
    await expect(state.updateMetric(9, { weight: 69.5 })).resolves.toEqual(createMetric())
    // 不再自動重抓列表——呼叫端（useBodyMetricPage）自行決定要重抓還是直接寫本地鏡像
    expect(mocks.fetchPaginatedRange).not.toHaveBeenCalled()
    expect(mocks.success).toHaveBeenNthCalledWith(1, '已新增體態紀錄')
    expect(mocks.success).toHaveBeenNthCalledWith(2, '已更新體態紀錄')

    mocks.create.mockRejectedValueOnce(createError)
    await expect(state.createMetric({ record_date: '2026-07-26', weight: 69 })).resolves.toBeNull()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      createError,
      '新增失敗，請稍後再試',
    )
    unmount()
  })

  it('連不上伺服器（status 0）時，createMetric／updateMetric 只呼叫 onNetworkDown，不重複跳錯誤 toast', async () => {
    const networkError = new AppError({
      message: '無法連線到伺服器',
      code: 'UNKNOWN',
      status: 0,
      handled: true,
    })
    mocks.create.mockRejectedValueOnce(networkError)
    mocks.update.mockRejectedValueOnce(networkError)
    const { state, unmount } = mountBodyMetric()
    const onNetworkDown = vi.fn()

    await expect(
      state.createMetric({ record_date: '2026-07-25', weight: 70 }, { onNetworkDown }),
    ).resolves.toBeNull()
    await expect(state.updateMetric(9, { weight: 69 }, { onNetworkDown })).resolves.toBeNull()

    expect(onNetworkDown).toHaveBeenCalledTimes(2)
    expect(mocks.markServerUnavailable).toHaveBeenCalledTimes(2)
    // 呼叫端（useBodyMetricPage）自己會在 onNetworkDown 後跳「已先存在本機」的警告，
    // 這裡不能再跳一次錯誤 toast，否則同一次操作連續跳兩則矛盾訊息（見 F03 修復）。
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('連不上伺服器（閘道回報 502/503/504）時同樣視為伺服器不可用，不是只有 status 0 才算', async () => {
    const gatewayError = new AppError({
      message: '服務暫時無法使用',
      code: 'UNKNOWN',
      status: 503,
      handled: true,
    })
    mocks.create.mockRejectedValueOnce(gatewayError)
    const { state, unmount } = mountBodyMetric()
    const onNetworkDown = vi.fn()

    await state.createMetric({ record_date: '2026-07-25', weight: 70 }, { onNetworkDown })

    expect(onNetworkDown).toHaveBeenCalledTimes(1)
    expect(mocks.markServerUnavailable).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('非連線問題的錯誤不觸發 onNetworkDown', async () => {
    mocks.create.mockRejectedValueOnce(
      new AppError({ message: '驗證失敗', code: 'VALIDATION_ERROR', status: 422, handled: true }),
    )
    const { state, unmount } = mountBodyMetric()
    const onNetworkDown = vi.fn()

    await state.createMetric({ record_date: '2026-07-25', weight: 70 }, { onNetworkDown })

    expect(onNetworkDown).not.toHaveBeenCalled()
    expect(mocks.markServerUnavailable).not.toHaveBeenCalled()
    unmount()
  })

  it('deleteMetric 連不上伺服器時，透過 confirmAndDelete 的 onError 呼叫 onNetworkDown', async () => {
    const { state, unmount } = mountBodyMetric()
    const onNetworkDown = vi.fn()

    await state.deleteMetric(9, { onNetworkDown })

    const call = mocks.confirmAndDelete.mock.calls[0]?.[1] as { onError?: (err: unknown) => void }
    const networkError = new AppError({
      message: '無法連線到伺服器',
      code: 'UNKNOWN',
      status: 0,
      handled: true,
    })
    await call.onError?.(networkError)

    expect(onNetworkDown).toHaveBeenCalledTimes(1)
    expect(mocks.markServerUnavailable).toHaveBeenCalledTimes(1)
    // 呼叫端（useBodyMetricPage）自己會在 onNetworkDown 後跳「已排入待同步刪除」的警告，
    // 這裡不能再跳一次錯誤 toast，否則同一次操作連續跳兩則矛盾訊息（見 F03 修復）。
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('刪除委派 confirm flow，setDateRange 同步更新日期區間', async () => {
    const { state, unmount } = mountBodyMetric()
    state.setDateRange('2026-07-01', '2026-07-31')
    expect(state.queryParams).toEqual({
      start_date: '2026-07-01',
      end_date: '2026-07-31',
    })

    await state.deleteMetric(9)
    expect(mocks.confirmAndDelete).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        message: '確定要刪除這筆體態紀錄嗎？',
        successMessage: '已刪除',
        errorFallback: '刪除失敗，請稍後再試',
      }),
    )
    const execute = mocks.confirmAndDelete.mock.calls[0]?.[0] as (() => Promise<void>) | undefined
    await execute?.()
    expect(mocks.delete).toHaveBeenCalledWith(9)
    unmount()
  })

  it('新增、更新與刪除的 result=false 不刷新且不誤報成功', async () => {
    mocks.create.mockResolvedValueOnce({
      result: false,
      message: '體重格式錯誤',
      data: null,
    })
    mocks.update.mockResolvedValueOnce({ result: false, data: null })
    mocks.delete.mockResolvedValueOnce({
      result: false,
      message: '紀錄已不存在',
      data: undefined,
    })
    mocks.confirmAndDelete.mockImplementationOnce(
      async (run: () => Promise<boolean | void>): Promise<boolean> => (await run()) !== false,
    )
    const { state, unmount } = mountBodyMetric()

    await expect(state.createMetric({ record_date: '2026-07-25', weight: 70 })).resolves.toBeNull()
    await expect(state.updateMetric(9, { weight: 69 })).resolves.toBeNull()
    await expect(state.deleteMetric(9)).resolves.toBe(false)

    expect(mocks.error).toHaveBeenNthCalledWith(1, '體重格式錯誤')
    expect(mocks.error).toHaveBeenNthCalledWith(2, '更新失敗，請稍後再試')
    expect(mocks.error).toHaveBeenNthCalledWith(3, '紀錄已不存在')
    expect(mocks.fetchPaginatedRange).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })
})
