import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ActivityLevel } from '@/core/types'
import type { BodyMetricItem, CreateBodyMetricData } from '../types'
import type { UseBodyMetricReturn } from './useBodyMetric'
import { useBodyMetricPage, type UseBodyMetricPageReturn } from './useBodyMetricPage'

const mocks = vi.hoisted(() => ({
  createMetric: vi.fn(),
  deleteMetric: vi.fn(),
  fetchBodyMetrics: vi.fn(),
  fetchLatestBodyMetric: vi.fn(),
  setDateRange: vi.fn(),
  updateMetric: vi.fn(),
  useBodyMetric: vi.fn(),
}))

vi.mock('./useBodyMetric', () => ({
  useBodyMetric: mocks.useBodyMetric,
}))

vi.mock('@/core/utils/date', () => ({
  formatDateLocal: (): string => '2026-07-25',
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
    ...overrides,
  }
}

interface BodyMetricContexts {
  summary: UseBodyMetricReturn
  history: UseBodyMetricReturn
}

function createContexts(items: BodyMetricItem[] = []): BodyMetricContexts {
  const summary: UseBodyMetricReturn = {
    createMetric: vi.fn(),
    deleteMetric: vi.fn(),
    fetchBodyMetrics: vi.fn(),
    fetchLatestBodyMetric: mocks.fetchLatestBodyMetric,
    isLatestLoading: ref(false),
    isRangeIncomplete: ref(false),
    items: ref([]),
    latestItem: ref(createMetric()),
    loading: ref(false),
    queryLatestParams: reactive({ as_of_date: '2026-07-25' }),
    queryParams: reactive({
      page: 1,
      per_page: 100,
      start_date: '2026-07-25',
      end_date: '2026-07-25',
    }),
    setDateRange: vi.fn(),
    total: ref(0),
    updateMetric: vi.fn(),
  }
  const history: UseBodyMetricReturn = {
    createMetric: mocks.createMetric,
    deleteMetric: mocks.deleteMetric,
    fetchBodyMetrics: mocks.fetchBodyMetrics,
    fetchLatestBodyMetric: vi.fn(),
    isLatestLoading: ref(false),
    isRangeIncomplete: ref(false),
    items: ref(items),
    latestItem: ref(null),
    loading: ref(false),
    queryLatestParams: reactive({ as_of_date: '2026-07-25' }),
    queryParams: reactive({
      page: 1,
      per_page: 100,
      start_date: '2026-07-25',
      end_date: '2026-07-25',
    }),
    setDateRange: mocks.setDateRange,
    total: ref(items.length),
    updateMetric: mocks.updateMetric,
  }
  return { summary, history }
}

interface MountedBodyMetricPage {
  state: UseBodyMetricPageReturn
  contexts: BodyMetricContexts
  unmount: () => void
}

function mountBodyMetricPage(items: BodyMetricItem[] = []): MountedBodyMetricPage {
  const contexts = createContexts(items)
  mocks.useBodyMetric.mockReturnValueOnce(contexts.summary).mockReturnValueOnce(contexts.history)
  let captured: UseBodyMetricPageReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useBodyMetricPage()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Body Metric page flow was not created')
  return {
    state: captured,
    contexts,
    unmount: () => wrapper.unmount(),
  }
}

describe('useBodyMetricPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createMetric.mockResolvedValue(true)
    mocks.deleteMetric.mockResolvedValue(true)
    mocks.fetchBodyMetrics.mockResolvedValue(undefined)
    mocks.fetchLatestBodyMetric.mockResolvedValue(undefined)
    mocks.updateMetric.mockResolvedValue(true)
  })

  it('selectedDate 立即取得 latest，日期變更同步 as_of_date', async () => {
    const page = mountBodyMetricPage()
    await flushPromises()

    expect(mocks.fetchLatestBodyMetric).toHaveBeenCalledTimes(1)
    page.state.selectedDate.value = '2026-07-26'
    await flushPromises()

    expect(page.contexts.summary.queryLatestParams.as_of_date).toBe('2026-07-26')
    expect(mocks.fetchLatestBodyMetric).toHaveBeenCalledTimes(2)
    page.unmount()
  })

  it('圖表 range 委派 history 並依 record_date 由舊到新排序', async () => {
    const newer = createMetric({ id: 2, record_date: '2026-07-26' })
    const older = createMetric({ id: 1, record_date: '2026-07-20' })
    const page = mountBodyMetricPage([newer, older])
    await flushPromises()

    await page.state.handleChartRangeChange({
      start: '2026-07-20',
      end: '2026-07-26',
    })

    expect(mocks.setDateRange).toHaveBeenCalledWith('2026-07-20', '2026-07-26')
    expect(mocks.fetchBodyMetrics).toHaveBeenCalledTimes(1)
    expect(page.state.sortedChartItems.value.map((item) => item.id)).toEqual([1, 2])
    page.unmount()
  })

  it('新增送出期間忽略重複操作，成功後關閉 Dialog 並刷新 latest', async () => {
    const deferred = createDeferred<boolean>()
    mocks.createMetric.mockReturnValue(deferred.promise)
    const page = mountBodyMetricPage()
    await flushPromises()
    mocks.fetchLatestBodyMetric.mockClear()
    page.state.openDialog()
    const payload: CreateBodyMetricData = {
      record_date: '2026-07-25',
      weight: 70,
    }

    const first = page.state.handleSubmit(payload)
    const second = page.state.handleSubmit(payload)

    expect(page.state.isFormSubmitting.value).toBe(true)
    expect(mocks.createMetric).toHaveBeenCalledTimes(1)
    deferred.resolve(true)
    await Promise.all([first, second])

    expect(page.state.isDialogVisible.value).toBe(false)
    expect(mocks.fetchLatestBodyMetric).toHaveBeenCalledTimes(1)
    expect(page.state.isFormSubmitting.value).toBe(false)
    page.unmount()
  })

  it('更新失敗時保留 editing item 與 Dialog 供重試', async () => {
    mocks.updateMetric.mockResolvedValueOnce(false)
    const item = createMetric()
    const page = mountBodyMetricPage([item])
    await flushPromises()
    page.state.openDialog(item)

    await page.state.handleSubmit({ weight: 69.5 })

    expect(mocks.updateMetric).toHaveBeenCalledWith(9, { weight: 69.5 })
    expect(page.state.isDialogVisible.value).toBe(true)
    expect(page.state.editingItem.value).toStrictEqual(item)
    expect(page.state.isFormSubmitting.value).toBe(false)
    page.unmount()
  })

  it('刪除取消或失敗時不刷新 latest；成功後才刷新', async () => {
    mocks.deleteMetric.mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    const page = mountBodyMetricPage()
    await flushPromises()
    mocks.fetchLatestBodyMetric.mockClear()

    await page.state.handleDelete(9)
    expect(mocks.fetchLatestBodyMetric).not.toHaveBeenCalled()

    await page.state.handleDelete(9)
    expect(mocks.fetchLatestBodyMetric).toHaveBeenCalledTimes(1)
    page.unmount()
  })
})
