import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type {
  FinanceAccountMirrorRecord,
  FinanceBudgetMirrorRecord,
  FinanceCategoryMirrorRecord,
  FinanceGoalMirrorRecord,
  FinanceTransactionMirrorRecord,
} from '../offline/types'
import type { FinanceDashboard } from '../types'
import { createFinanceDashboard } from '../test/fixtures'
import { useFinanceDashboard, type UseFinanceDashboardReturn } from './useFinanceDashboard'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useFinanceTransactions.spec.ts 的同類註解。
  shouldUseLocalMirror: { value: false },
}))

vi.mock('@/offline/mode/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: mocks.shouldUseLocalMirror }),
}))
vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: { value: true } }),
}))

vi.mock('../api', () => ({
  financeDashboardAPI: {
    get: mocks.get,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason: unknown) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined
  let reject: (reason: unknown) => void = () => undefined
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function mountDashboard(): { state: UseFinanceDashboardReturn; unmount: () => void } {
  let captured: UseFinanceDashboardReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFinanceDashboard()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Finance Dashboard composable was not created')
  return { state: captured, unmount: () => wrapper.unmount() }
}

function accountMirrorRow(
  overrides: Partial<FinanceAccountMirrorRecord> = {},
): FinanceAccountMirrorRecord {
  return {
    clientUuid: 'acc-1',
    serverId: 7,
    name: '日常帳戶',
    accountType: 'bank',
    accountNature: 'asset',
    currency: 'TWD',
    initialBalance: 1000,
    currentBalance: 1000,
    note: null,
    creditCardSettings: null,
    isClosed: false,
    syncStatus: 'synced',
    ...overrides,
  }
}

function transactionMirrorRow(
  overrides: Partial<FinanceTransactionMirrorRecord> = {},
): FinanceTransactionMirrorRecord {
  return {
    clientUuid: 'tx-1',
    serverId: 5,
    accountClientUuid: 'acc-1',
    categoryClientUuid: null,
    transactionType: 'expense',
    amount: 120,
    transactionAt: new Date().toISOString(),
    merchant: '同步後交易',
    description: null,
    note: null,
    transferAccountClientUuid: null,
    syncStatus: 'synced',
    ...overrides,
  }
}

function categoryMirrorRow(
  overrides: Partial<FinanceCategoryMirrorRecord> = {},
): FinanceCategoryMirrorRecord {
  return {
    clientUuid: 'cat-1',
    serverId: 11,
    name: '餐飲',
    categoryType: 'expense',
    icon: '🍜',
    color: '#f59e0b',
    isSystem: false,
    sortOrder: 0,
    parentServerId: null,
    parentClientUuid: null,
    syncStatus: 'synced',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  }
}

function budgetMirrorRow(
  overrides: Partial<FinanceBudgetMirrorRecord> = {},
): FinanceBudgetMirrorRecord {
  return {
    clientUuid: 'b-1',
    serverId: 5,
    name: '同步後預算',
    periodType: 'monthly',
    billingStartDay: 1,
    totalLimitAmount: 10000,
    isActive: true,
    items: [],
    syncStatus: 'synced',
    ...overrides,
  }
}

function goalMirrorRow(overrides: Partial<FinanceGoalMirrorRecord> = {}): FinanceGoalMirrorRecord {
  return {
    clientUuid: 'g-1',
    serverId: 5,
    name: '同步後目標',
    targetAmount: 50000,
    linkedAccountClientUuid: 'acc-1',
    targetDate: null,
    note: null,
    status: 'active',
    syncStatus: 'synced',
    ...overrides,
  }
}

async function waitUntil(predicate: () => boolean, timeoutMs = 2000): Promise<void> {
  const start = Date.now()
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error('waitUntil: condition never became true')
    await flushPromises()
  }
}

describe('useFinanceDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    // 這份測試專門測「已同步」路徑（既有線上 API 行為）；Local-Only 分支另見下方
    // 「本地優先讀取」describe 區塊。
    mocks.shouldUseLocalMirror.value = false
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [SystemModuleCode.FINANCE],
      },
    } as never)
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    mocks.get.mockResolvedValue({ result: true, data: createFinanceDashboard() })
  })

  it('掛載自動載入聚合資料', async () => {
    const { state, unmount } = mountDashboard()
    expect(state.isLoading.value).toBe(true)
    await flushPromises()

    expect(mocks.get).toHaveBeenCalledTimes(1)
    expect(state.dashboard.value?.net_worth).toBe(1000)
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it('重疊請求只採用最新回應且不被舊請求提前清 loading', async () => {
    const older = createDeferred<{ result: boolean; data: FinanceDashboard }>()
    const newer = createDeferred<{ result: boolean; data: FinanceDashboard }>()
    mocks.get.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
    const { state, unmount } = mountDashboard()
    const latestRequest = state.fetchDashboard()

    older.resolve({ result: true, data: createFinanceDashboard({ net_worth: 1 }) })
    await flushPromises()
    expect(state.dashboard.value).toBeNull()
    expect(state.isLoading.value).toBe(true)

    newer.resolve({ result: true, data: createFinanceDashboard({ net_worth: 2 }) })
    await latestRequest
    expect(state.dashboard.value?.net_worth).toBe(2)
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it('只有最新錯誤顯示 fallback', async () => {
    const stale = createDeferred<{ result: boolean; data: FinanceDashboard }>()
    const latest = createDeferred<{ result: boolean; data: FinanceDashboard }>()
    mocks.get.mockReturnValueOnce(stale.promise).mockReturnValueOnce(latest.promise)
    const { state, unmount } = mountDashboard()
    const latestRequest = state.fetchDashboard()

    stale.reject(new Error('stale'))
    await flushPromises()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()

    const error = new Error('latest')
    latest.reject(error)
    await latestRequest
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '儀表板載入失敗')
    unmount()
  })
})

describe('useFinanceDashboard（已同步 + 本地優先讀取偏好開啟，例如 PWA standalone）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mocks.shouldUseLocalMirror.value = true
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
    await offlineDb.financeBudgetMirror.clear()
    await offlineDb.financeGoalMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeAccountMirror.put(accountMirrorRow())
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [SystemModuleCode.FINANCE],
      },
    } as never)
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
  })

  it('讀取改走本地鏡像重算，不呼叫線上 API', async () => {
    await offlineDb.financeTransactionMirror.put(transactionMirrorRow())
    const { state, unmount } = mountDashboard()

    await waitUntil(() => state.dashboard.value !== null)

    expect(state.dashboard.value?.net_worth).toBe(1000)
    expect(mocks.get).not.toHaveBeenCalled()
    unmount()
  })

  it('已封存的帳戶不列入帳戶清單，也不算進淨資產（比照後端只列未封存帳戶）', async () => {
    await offlineDb.financeAccountMirror.put(
      accountMirrorRow({
        clientUuid: 'acc-closed',
        serverId: 8,
        currentBalance: 500,
        isClosed: true,
      }),
    )
    const { state, unmount } = mountDashboard()

    await waitUntil(() => state.dashboard.value !== null)

    expect(state.dashboard.value?.net_worth).toBe(1000)
    expect(state.dashboard.value?.accounts.map((a) => a.client_uuid)).toEqual(['acc-1'])
    unmount()
  })

  it('pending_delete 的交易/預算/目標（已同步過但還沒真的推送刪除）不會算進儀表板（M-FINANCE-01 迴歸測試）', async () => {
    await offlineDb.financeTransactionMirror.put(transactionMirrorRow())
    await offlineDb.financeTransactionMirror.put(
      transactionMirrorRow({
        clientUuid: 'tx-deleted',
        syncStatus: 'pending_delete',
        amount: 99999,
      }),
    )
    await offlineDb.financeBudgetMirror.put(budgetMirrorRow())
    await offlineDb.financeBudgetMirror.put(
      budgetMirrorRow({ clientUuid: 'b-deleted', syncStatus: 'pending_delete' }),
    )
    await offlineDb.financeGoalMirror.put(goalMirrorRow())
    await offlineDb.financeGoalMirror.put(
      goalMirrorRow({ clientUuid: 'g-deleted', syncStatus: 'pending_delete' }),
    )
    const { state, unmount } = mountDashboard()

    await waitUntil(() => state.dashboard.value !== null)

    expect(state.dashboard.value?.recent_transactions).toHaveLength(1)
    expect(state.dashboard.value?.recent_transactions[0]?.client_uuid).toBe('tx-1')
    expect(state.dashboard.value?.active_budgets).toHaveLength(1)
    expect(state.dashboard.value?.active_budgets[0]?.budget.client_uuid).toBe('b-1')
    expect(state.dashboard.value?.active_goals).toHaveLength(1)
    expect(state.dashboard.value?.active_goals[0]?.client_uuid).toBe('g-1')
    unmount()
  })

  it('本機最近交易會帶分類與轉入帳戶的顯示資料', async () => {
    await offlineDb.financeAccountMirror.put(
      accountMirrorRow({
        clientUuid: 'acc-transfer',
        serverId: 8,
        name: '轉入帳戶',
        currentBalance: 500,
        isClosed: true,
      }),
    )
    await offlineDb.financeCategoryMirror.put(categoryMirrorRow())
    await offlineDb.financeTransactionMirror.bulkPut([
      transactionMirrorRow({
        clientUuid: 'tx-category',
        categoryClientUuid: 'cat-1',
        transactionAt: '2026-09-23T12:00:00Z',
      }),
      transactionMirrorRow({
        clientUuid: 'tx-transfer',
        transactionType: 'transfer',
        transferAccountClientUuid: 'acc-transfer',
        transactionAt: '2026-09-24T12:00:00Z',
      }),
    ])
    const { state, unmount } = mountDashboard()

    await waitUntil(() => state.dashboard.value !== null)

    const recentTransactions = state.dashboard.value?.recent_transactions ?? []
    expect(recentTransactions.find((tx) => tx.client_uuid === 'tx-category')).toMatchObject({
      category_id: expect.any(Number),
      category: { name: '餐飲', icon: '🍜' },
    })
    expect(recentTransactions.find((tx) => tx.client_uuid === 'tx-transfer')).toMatchObject({
      transfer_account_id: expect.any(Number),
      transfer_account: { name: '轉入帳戶' },
    })
    unmount()
  })
})
