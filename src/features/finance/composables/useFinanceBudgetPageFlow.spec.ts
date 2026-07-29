import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BudgetItem } from '../types'
import {
  createBudgetPayload,
  createBudgetSummary,
  createFinanceBudget,
  createFinanceCategory,
} from '../test/fixtures'
import {
  useFinanceBudgetPageFlow,
  type UseFinanceBudgetPageFlowReturn,
} from './useFinanceBudgetPageFlow'

const mocks = vi.hoisted(() => ({
  createBudget: vi.fn(),
  handleDelete: vi.fn(),
  updateBudget: vi.fn(),
  useFinanceBudgets: vi.fn(),
  useFinanceCategories: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    warning: mocks.warning,
  },
}))

vi.mock('./useFinanceBudgets', () => ({
  useFinanceBudgets: mocks.useFinanceBudgets,
}))

vi.mock('./useFinanceCategories', () => ({
  useFinanceCategories: mocks.useFinanceCategories,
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
  budgets: BudgetItem[] = [createFinanceBudget()],
): UseFinanceBudgetPageFlowReturn {
  mocks.useFinanceBudgets.mockReturnValue({
    createBudget: mocks.createBudget,
    fetchData: vi.fn(),
    fetchSummaries: vi.fn(),
    handleDelete: mocks.handleDelete,
    isLoading: ref(false),
    isSummaryLoading: ref(false),
    list: ref(budgets),
    summaries: ref([createBudgetSummary()]),
    updateBudget: mocks.updateBudget,
  })
  mocks.useFinanceCategories.mockReturnValue({
    allCategories: ref([]),
    createCategory: vi.fn(),
    deleteCategory: vi.fn(),
    expenseCategories: ref([createFinanceCategory()]),
    fetchCategories: vi.fn(),
    incomeCategories: ref([]),
    isLoading: ref(false),
    updateCategory: vi.fn(),
  })
  return useFinanceBudgetPageFlow()
}

describe('useFinanceBudgetPageFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createBudget.mockResolvedValue(true)
    mocks.updateBudget.mockResolvedValue(true)
  })

  it('建立與編輯開關 Dialog，找不到 ID 時不改變狀態', () => {
    const budget = createFinanceBudget()
    const state = createFlow([budget])

    state.openCreate()
    expect(state.showDialog.value).toBe(true)
    expect(state.editingItem.value).toBeNull()

    state.openEdit(999)
    expect(state.editingItem.value).toBeNull()

    state.openEdit(budget.id)
    expect(state.editingItem.value).toEqual(budget)
  })

  it('送出期間忽略重複建立，成功後關閉 Dialog', async () => {
    const deferred = createDeferred<boolean>()
    mocks.createBudget.mockReturnValue(deferred.promise)
    const state = createFlow()
    state.openCreate()
    const payload = createBudgetPayload()

    const first = state.handleSubmit(payload)
    const second = state.handleSubmit(payload)

    expect(mocks.createBudget).toHaveBeenCalledTimes(1)
    expect(state.isSubmitting.value).toBe(true)
    deferred.resolve(true)
    await Promise.all([first, second])

    expect(state.showDialog.value).toBe(false)
    expect(state.editingItem.value).toBeNull()
    expect(state.isSubmitting.value).toBe(false)
  })

  it('更新失敗時保留 Dialog，並正確衍生活躍／停用與 loading', async () => {
    mocks.updateBudget.mockResolvedValueOnce(false)
    const active = createFinanceBudget()
    const inactive = createFinanceBudget({ id: 6, is_active: false })
    const state = createFlow([active, inactive])
    state.openEdit(inactive.id)

    await state.handleSubmit({ name: '重試' }, inactive.id)

    expect(state.showDialog.value).toBe(true)
    expect(state.inactiveBudgets.value).toEqual([inactive])
    expect(state.activeSummaries.value).toHaveLength(1)
    expect(state.totalBudgetLoading.value).toBe(false)
  })

  it('轉送 Dialog 的驗證失敗訊息交由 ElMessage 顯示', () => {
    const state = createFlow()

    state.handleValidationError('每個分類預算項目都必須填入有效的正數金額')

    expect(mocks.warning).toHaveBeenCalledWith('每個分類預算項目都必須填入有效的正數金額')
  })
})
