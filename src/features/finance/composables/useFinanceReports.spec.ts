import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FinanceCategoryMirrorRecord, FinanceTransactionMirrorRecord } from '../offline/types'
import type { MonthlyReport } from '../types'
import { createMonthlyReport, createTrendReport } from '../test/fixtures'
import { useFinanceReports, type UseFinanceReportsReturn } from './useFinanceReports'

const mocks = vi.hoisted(() => ({
  getMonthly: vi.fn(),
  getTrend: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useExerciseSelector.spec.ts 的同類註解。
  shouldUseLocalMirror: { value: false },
  listLocalTransactions: vi.fn(),
  listLocalCategories: vi.fn(),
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

vi.mock('./useFinanceAccessMode', () => ({
  useFinanceAccessMode: () => ({ shouldReadLocalMirror: mocks.shouldUseLocalMirror }),
}))

vi.mock('../offline/transactionRepository', () => ({
  listTransactions: mocks.listLocalTransactions,
}))

vi.mock('../offline/categoryRepository', () => ({
  listCategories: mocks.listLocalCategories,
}))

function createLocalTransaction(
  overrides: Partial<FinanceTransactionMirrorRecord> = {},
): FinanceTransactionMirrorRecord {
  return {
    clientUuid: 'tx-uuid',
    serverId: null,
    syncStatus: 'synced',
    accountClientUuid: 'account-uuid',
    categoryClientUuid: null,
    transactionType: 'expense',
    amount: 100,
    transactionAt: '2026-07-10T05:00:00Z',
    merchant: null,
    description: null,
    note: null,
    transferAccountClientUuid: null,
    ...overrides,
  }
}

function createLocalCategory(
  overrides: Partial<FinanceCategoryMirrorRecord> = {},
): FinanceCategoryMirrorRecord {
  return {
    clientUuid: 'category-uuid',
    serverId: null,
    isSystem: false,
    syncStatus: 'synced',
    name: '分類',
    categoryType: 'expense',
    icon: null,
    color: null,
    sortOrder: 0,
    parentServerId: null,
    parentClientUuid: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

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
    mocks.shouldUseLocalMirror.value = false
    mocks.getMonthly.mockResolvedValue({ result: true, data: createMonthlyReport() })
    mocks.getTrend.mockResolvedValue({ result: true, data: createTrendReport() })
    mocks.listLocalTransactions.mockResolvedValue([])
    mocks.listLocalCategories.mockResolvedValue([])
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

  it('預設年月以台北曆日為準，不受裝置時區影響（月份交界）', async () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    vi.setSystemTime(new Date('2026-08-31T20:00:00Z')) // 台北 09-01；洛杉磯 08-31
    const { state, unmount } = mountReports()
    await flushPromises()

    expect(state.selectedYear.value).toBe(2026)
    expect(state.selectedMonth.value).toBe(9)
    expect(mocks.getMonthly).toHaveBeenCalledWith({ year: 2026, month: 9 })
    unmount()
    vi.unstubAllEnvs()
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

  it('先成功、改篩選後失敗時清掉舊報表，不把舊區間的數字顯示在新選取值下', async () => {
    const { state, unmount } = mountReports()
    await flushPromises()
    expect(state.monthlyReport.value).not.toBeNull()
    expect(state.trendReport.value).not.toBeNull()

    mocks.getMonthly.mockRejectedValueOnce(new Error('monthly failed'))
    mocks.getTrend.mockRejectedValueOnce(new Error('trend failed'))
    state.selectedMonth.value = 8
    state.trendMonths.value = 12
    await flushPromises()

    expect(state.monthlyReport.value).toBeNull()
    expect(state.trendReport.value).toBeNull()
    unmount()
  })

  describe('本地優先讀取（Local-Only 或本機優先偏好）', () => {
    beforeEach(() => {
      mocks.shouldUseLocalMirror.value = true
      mocks.listLocalCategories.mockResolvedValue([
        createLocalCategory({ clientUuid: 'cat-food', name: '餐飲' }),
        createLocalCategory({ clientUuid: 'cat-transport', name: '交通' }),
      ])
      mocks.listLocalTransactions.mockResolvedValue([
        // 7 月收入，未分類
        createLocalTransaction({
          clientUuid: 'tx-income',
          transactionType: 'income',
          amount: 50000,
          transactionAt: '2026-07-05T01:00:00Z', // TPE 07-05 09:00
        }),
        // 7 月支出，餐飲
        createLocalTransaction({
          clientUuid: 'tx-food',
          transactionType: 'expense',
          categoryClientUuid: 'cat-food',
          amount: 12000,
          transactionAt: '2026-07-10T05:00:00Z', // TPE 07-10 13:00
        }),
        // 7 月支出，交通
        createLocalTransaction({
          clientUuid: 'tx-transport',
          transactionType: 'expense',
          categoryClientUuid: 'cat-transport',
          amount: 3000,
          transactionAt: '2026-07-20T10:00:00Z', // TPE 07-20 18:00
        }),
        // 轉帳不算收支，兩份報表都應該被排除
        createLocalTransaction({
          clientUuid: 'tx-transfer',
          transactionType: 'transfer',
          amount: 500,
          transactionAt: '2026-07-12T01:00:00Z',
        }),
        // 6 月支出，趨勢報表才看得到，月報表應排除
        createLocalTransaction({
          clientUuid: 'tx-june',
          transactionType: 'expense',
          amount: 999,
          transactionAt: '2026-06-30T10:00:00Z', // TPE 06-30 18:00
        }),
      ])
    })

    it('月報表直接從本地鏡像重算，不打 API', async () => {
      const { state, unmount } = mountReports()
      await flushPromises()

      expect(mocks.getMonthly).not.toHaveBeenCalled()
      expect(state.monthlyReport.value).toEqual({
        year: 2026,
        month: 7,
        total_income: 50000,
        total_expense: 15000,
        balance: 35000,
        income_breakdown: [
          {
            category_id: null,
            category_name: '未分類',
            category_icon: null,
            category_color: null,
            amount: 50000,
            percentage: 100,
          },
        ],
        expense_breakdown: [
          {
            category_id: expect.any(Number),
            category_name: '餐飲',
            category_icon: null,
            category_color: null,
            amount: 12000,
            percentage: 80,
          },
          {
            category_id: expect.any(Number),
            category_name: '交通',
            category_icon: null,
            category_color: null,
            amount: 3000,
            percentage: 20,
          },
        ],
      })
      unmount()
    })

    it('分類佔比的半數依後端 HALF_UP 規則進位', async () => {
      mocks.listLocalTransactions.mockResolvedValue([
        createLocalTransaction({
          clientUuid: 'tx-rounding-half',
          categoryClientUuid: 'cat-food',
          amount: 2.01,
        }),
        createLocalTransaction({
          clientUuid: 'tx-rounding-rest',
          categoryClientUuid: 'cat-transport',
          amount: 17.99,
        }),
      ])

      const { state, unmount } = mountReports()
      await flushPromises()

      const food = state.monthlyReport.value?.expense_breakdown.find(
        (item) => item.category_name === '餐飲',
      )
      expect(food?.percentage).toBe(10.1)
      unmount()
    })

    it('金額總計以 HALF_UP 進位（1.005 → 1.01，不受二進位浮點影響）', async () => {
      mocks.listLocalTransactions.mockResolvedValue([
        createLocalTransaction({
          clientUuid: 'tx-half-up',
          categoryClientUuid: 'cat-food',
          amount: 1.005,
        }),
      ])

      const { state, unmount } = mountReports()
      await flushPromises()

      expect(state.monthlyReport.value?.total_expense).toBe(1.01)
      unmount()
    })

    it('趨勢報表把 6 月支出算進去，不打 API', async () => {
      const { state, unmount } = mountReports()
      await flushPromises()

      expect(mocks.getTrend).not.toHaveBeenCalled()
      const months = state.trendReport.value?.months ?? []
      expect(months.map((m) => `${m.year}-${m.month}`)).toEqual([
        '2026-2',
        '2026-3',
        '2026-4',
        '2026-5',
        '2026-6',
        '2026-7',
      ])
      expect(months.find((m) => m.month === 6)).toMatchObject({
        income: 0,
        expense: 999,
        balance: -999,
      })
      expect(months.find((m) => m.month === 7)).toMatchObject({
        income: 50000,
        expense: 15000,
        balance: 35000,
      })
      unmount()
    })

    it('pending_delete 的交易（已同步過但還沒真的推送刪除）不會算進月報表與趨勢報表', async () => {
      mocks.listLocalTransactions.mockResolvedValue([
        createLocalTransaction({
          clientUuid: 'tx-food',
          transactionType: 'expense',
          amount: 12000,
          transactionAt: '2026-07-10T05:00:00Z',
        }),
        createLocalTransaction({
          clientUuid: 'tx-deleted',
          syncStatus: 'pending_delete',
          transactionType: 'expense',
          amount: 99999,
          transactionAt: '2026-07-11T05:00:00Z',
        }),
      ])
      const { state, unmount } = mountReports()
      await flushPromises()

      expect(state.monthlyReport.value).toMatchObject({ total_expense: 12000 })
      const months = state.trendReport.value?.months ?? []
      expect(months.find((m) => m.month === 7)).toMatchObject({ expense: 12000 })
      unmount()
    })
  })
})
