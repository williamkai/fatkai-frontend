import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MonthlyReport } from '../types'
import { createMonthlyReport, createTrendReport } from '../test/fixtures'
import { useFinanceReports, type UseFinanceReportsReturn } from './useFinanceReports'

const mocks = vi.hoisted(() => ({
  getMonthly: vi.fn(),
  getTrend: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

vi.mock('../api', () => ({
  financeReportAPI: {
    getMonthly: mocks.getMonthly,
    getTrend: mocks.getTrend,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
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

function mountReports(): { state: UseFinanceReportsReturn; unmount: () => void } {
  let captured: UseFinanceReportsReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFinanceReports()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Finance Reports composable was not created')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useFinanceReports', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-25T04:00:00Z'))
    mocks.getMonthly.mockResolvedValue({ result: true, data: createMonthlyReport() })
    mocks.getTrend.mockResolvedValue({ result: true, data: createTrendReport() })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('掛載依當月平行載入月報與六個月趨勢', async () => {
    const { state, unmount } = mountReports()
    await flushPromises()

    expect(mocks.getMonthly).toHaveBeenCalledWith({ year: 2026, month: 7 })
    expect(mocks.getTrend).toHaveBeenCalledWith({ months: 6 })
    expect(state.monthlyReport.value?.balance).toBe(30000)
    expect(state.trendReport.value?.months).toHaveLength(1)
    expect(state.isMonthlyLoading.value).toBe(false)
    expect(state.isTrendLoading.value).toBe(false)
    unmount()
  })

  it('年月與趨勢期間變更會各自重新載入', async () => {
    const { state, unmount } = mountReports()
    await flushPromises()
    vi.clearAllMocks()

    state.selectedYear.value = 2025
    state.selectedMonth.value = 12
    state.trendMonths.value = 12
    await nextTick()
    await flushPromises()

    expect(mocks.getMonthly).toHaveBeenCalledWith({ year: 2025, month: 12 })
    expect(mocks.getTrend).toHaveBeenCalledWith({ months: 12 })
    unmount()
  })

  it('重疊月報只採用最新回應並維持正確 loading', async () => {
    const initialMonthly = createDeferred<{ result: boolean; data: MonthlyReport }>()
    const latestMonthly = createDeferred<{ result: boolean; data: MonthlyReport }>()
    mocks.getMonthly
      .mockReturnValueOnce(initialMonthly.promise)
      .mockReturnValueOnce(latestMonthly.promise)
    const { state, unmount } = mountReports()

    state.selectedMonth.value = 8
    await nextTick()
    const newest = createMonthlyReport({ month: 8, balance: 8000 })
    latestMonthly.resolve({ result: true, data: newest })
    await flushPromises()

    expect(state.monthlyReport.value).toEqual(newest)
    expect(state.isMonthlyLoading.value).toBe(false)

    initialMonthly.resolve({
      result: true,
      data: createMonthlyReport({ month: 7, balance: 7000 }),
    })
    await flushPromises()
    expect(state.monthlyReport.value).toEqual(newest)
    unmount()
  })

  it('月報與趨勢錯誤各使用專屬 fallback', async () => {
    const monthlyError = new Error('monthly failed')
    const trendError = new Error('trend failed')
    mocks.getMonthly.mockRejectedValueOnce(monthlyError)
    mocks.getTrend.mockRejectedValueOnce(trendError)
    const { unmount } = mountReports()
    await flushPromises()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(monthlyError, '月報表載入失敗')
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(trendError, '趨勢報表載入失敗')
    unmount()
  })
})
