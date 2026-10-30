import { computed, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TransactionQueryParams } from '../types'
import {
  createFinanceAccount,
  createFinanceCategory,
  createFinanceTransaction,
  createTransactionPayload,
} from '../test/fixtures'
import {
  useFinanceTransactionPageFlow,
  type UseFinanceTransactionPageFlowReturn,
} from './useFinanceTransactionPageFlow'

const mocks = vi.hoisted(() => ({
  showUnexpectedErrorToast: vi.fn(),
  changePage: vi.fn(),
  createTransaction: vi.fn(),
  fetchData: vi.fn(),
  refetchAccounts: vi.fn(),
  handleDelete: vi.fn(),
  handleSearch: vi.fn(),
  updateTransaction: vi.fn(),
  useFinanceAccounts: vi.fn(),
  useFinanceCategories: vi.fn(),
  useFinanceTransactions: vi.fn(),
  refreshDrafts: vi.fn(),
  retryBlocked: vi.fn(),
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showUnexpectedErrorToast: mocks.showUnexpectedErrorToast,
}))

vi.mock('./useFinanceAccounts', () => ({
  useFinanceAccounts: mocks.useFinanceAccounts,
}))

vi.mock('./useFinanceCategories', () => ({
  useFinanceCategories: mocks.useFinanceCategories,
}))

vi.mock('./useFinanceTransactionSync', () => ({
  useFinanceTransactionSync: () => ({
    refreshDrafts: mocks.refreshDrafts,
    retryBlocked: mocks.retryBlocked,
  }),
}))

vi.mock('./useFinanceTransactions', () => ({
  useFinanceTransactions: mocks.useFinanceTransactions,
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

function createFlow(
  queryParams: TransactionQueryParams = { page: 1, per_page: 20 },
): UseFinanceTransactionPageFlowReturn {
  mocks.useFinanceTransactions.mockReturnValue({
    changePage: mocks.changePage,
    createTransaction: mocks.createTransaction,
    fetchData: mocks.fetchData,
    handleDelete: mocks.handleDelete,
    handleSearch: mocks.handleSearch,
    isLoading: ref(false),
    list: ref([createFinanceTransaction()]),
    queryParams: reactive(queryParams),
    total: ref(1),
    updateTransaction: mocks.updateTransaction,
  })
  mocks.useFinanceAccounts.mockReturnValue({
    fetchData: mocks.refetchAccounts,
    list: ref([
      createFinanceAccount({ id: 1, is_leaf: false }),
      createFinanceAccount({ id: 2, parent_id: 1 }),
    ]),
  })
  mocks.useFinanceCategories.mockReturnValue({
    expenseCategories: computed(() => [createFinanceCategory()]),
    incomeCategories: computed(() => [
      createFinanceCategory({
        id: 4,
        name: '薪資',
        category_type: 'income',
      }),
    ]),
  })
  return useFinanceTransactionPageFlow()
}

describe('useFinanceTransactionPageFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createTransaction.mockResolvedValue(true)
    mocks.fetchData.mockResolvedValue(undefined)
    mocks.refetchAccounts.mockResolvedValue(undefined)
    mocks.handleDelete.mockResolvedValue(undefined)
    mocks.updateTransaction.mockResolvedValue(true)
    mocks.refreshDrafts.mockResolvedValue(undefined)
    mocks.retryBlocked.mockResolvedValue(undefined)
  })

  it('retrySync：先刷新草稿再對該筆呼叫 retryBlocked', async () => {
    const state = createFlow()

    await state.retrySync('tx-uuid')

    expect(mocks.retryBlocked).toHaveBeenCalledWith('tx-uuid')
    expect(mocks.refreshDrafts.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.retryBlocked.mock.invocationCallOrder[0]!,
    )
  })

  it('新增交易期間忽略重複操作，成功後刷新並關閉 Dialog', async () => {
    const deferred = createDeferred<boolean>()
    mocks.createTransaction.mockReturnValue(deferred.promise)
    const state = createFlow()
    state.openCreate()
    const payload = createTransactionPayload()

    const first = state.handleSubmit(payload)
    const second = state.handleSubmit(payload)

    expect(state.isSubmitting.value).toBe(true)
    expect(mocks.createTransaction).toHaveBeenCalledTimes(1)
    deferred.resolve(true)
    await Promise.all([first, second])

    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    expect(mocks.refetchAccounts).toHaveBeenCalledTimes(1)
    expect(state.showDialog.value).toBe(false)
    expect(state.editingItem.value).toBeNull()
    expect(state.isSubmitting.value).toBe(false)
  })

  it('新增表單失敗後重送沿用同一個 client_uuid，成功或重新開啟才換新', async () => {
    mocks.createTransaction.mockResolvedValueOnce(false).mockResolvedValue(true)
    const state = createFlow()
    state.openCreate()
    const payload = createTransactionPayload()

    await state.handleSubmit(payload) // 失敗：表單維持開啟
    await state.handleSubmit(payload) // 重試成功
    state.openCreate() // 重新開啟
    await state.handleSubmit(payload)

    const uuids = mocks.createTransaction.mock.calls.map((call) => call[0].client_uuid)
    expect(uuids[0]).toEqual(expect.any(String))
    expect(uuids[1]).toBe(uuids[0])
    expect(uuids[2]).toEqual(expect.any(String))
    expect(uuids[2]).not.toBe(uuids[0])
  })

  it('updateTransaction 遇到非預期錯誤（例如 IndexedDB reject）時顯示失敗、保留 Dialog 並解除 loading', async () => {
    const error = new Error('QuotaExceededError')
    mocks.updateTransaction.mockRejectedValueOnce(error)
    const transaction = createFinanceTransaction()
    const state = createFlow()
    state.openEdit(transaction)

    await state.handleSubmit({ amount: '150' }, transaction.id)

    expect(mocks.showUnexpectedErrorToast).toHaveBeenCalledWith(error, '交易儲存失敗')
    expect(state.showDialog.value).toBe(true)
    expect(state.isSubmitting.value).toBe(false)
  })

  it('更新失敗時保留交易與 Dialog 供重試', async () => {
    mocks.updateTransaction.mockResolvedValueOnce(false)
    const transaction = createFinanceTransaction()
    const state = createFlow()
    state.openEdit(transaction)

    await state.handleSubmit({ amount: '150' }, transaction.id)

    expect(mocks.updateTransaction).toHaveBeenCalledWith(9, { amount: '150' })
    expect(mocks.fetchData).not.toHaveBeenCalled()
    expect(state.showDialog.value).toBe(true)
    expect(state.editingItem.value).toStrictEqual(transaction)
    expect(state.isSubmitting.value).toBe(false)
  })

  it('日期變更套用 BaseDateRangePicker 夾齊後的區間並立即查詢', () => {
    const state = createFlow()

    state.handleDateChange({ start: '2026-07-20', end: '2026-07-25' })

    expect(state.selectedStartDate.value).toBe('2026-07-20')
    expect(state.selectedEndDate.value).toBe('2026-07-25')
    expect(state.queryParams.start_date).toBe('2026-07-20')
    expect(state.queryParams.end_date).toBe('2026-07-25')
    expect(mocks.handleSearch).toHaveBeenCalledTimes(1)
  })

  it('重設篩選清除帳戶、類型與日期，但保留分頁結構', () => {
    const state = createFlow({
      page: 3,
      per_page: 20,
      account_id: 1,
      transaction_type: 'expense',
      start_date: '2026-07-01',
      end_date: '2026-07-31',
    })
    state.selectedStartDate.value = '2026-07-01'
    state.selectedEndDate.value = '2026-07-31'

    state.resetFilters()

    expect(state.queryParams).toMatchObject({
      page: 3,
      per_page: 20,
      account_id: undefined,
      transaction_type: undefined,
      start_date: undefined,
      end_date: undefined,
    })
    expect(state.selectedStartDate.value).toBe('')
    expect(state.selectedEndDate.value).toBe('')
    expect(mocks.handleSearch).toHaveBeenCalledTimes(1)
  })

  it('提供帳戶階層選項、收入支出分類與固定交易類型', () => {
    const state = createFlow()

    expect(state.accountFilterOptions.value.map((option) => option.id)).toEqual([1, 2])
    expect(state.incomeCategories.value[0]?.name).toBe('薪資')
    expect(state.expenseCategories.value[0]?.name).toBe('餐飲')
    expect(state.transactionTypeFilterOptions.map((option) => option.value)).toEqual([
      'income',
      'expense',
      'transfer',
      'adjustment_add',
      'adjustment_sub',
    ])
  })
})
