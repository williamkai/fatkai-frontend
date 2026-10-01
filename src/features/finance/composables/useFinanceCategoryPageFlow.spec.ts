import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CategoryItem } from '../types'
import { createFinanceCategory } from '../test/fixtures'
import {
  useFinanceCategoryPageFlow,
  type UseFinanceCategoryPageFlowReturn,
} from './useFinanceCategoryPageFlow'

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  createCategory: vi.fn(),
  deleteCategory: vi.fn(),
  fetchCategories: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  updateCategory: vi.fn(),
  useFinanceCategories: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('./useFinanceCategories', () => ({
  useFinanceCategories: mocks.useFinanceCategories,
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: { warning: mocks.warning },
  ElMessageBox: {
    confirm: mocks.confirm,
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

function createFlow(categories: CategoryItem[] = []): UseFinanceCategoryPageFlowReturn {
  const allCategories = ref(categories)
  mocks.useFinanceCategories.mockReturnValue({
    allCategories,
    createCategory: mocks.createCategory,
    deleteCategory: mocks.deleteCategory,
    expenseCategories: ref(categories.filter((item) => item.category_type === 'expense')),
    fetchCategories: mocks.fetchCategories,
    incomeCategories: ref(categories.filter((item) => item.category_type === 'income')),
    isLoading: ref(false),
    updateCategory: mocks.updateCategory,
  })
  return useFinanceCategoryPageFlow()
}

describe('useFinanceCategoryPageFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.confirm.mockResolvedValue('confirm')
    mocks.createCategory.mockResolvedValue(true)
    mocks.deleteCategory.mockResolvedValue(true)
    mocks.fetchCategories.mockResolvedValue(undefined)
    mocks.updateCategory.mockResolvedValue(true)
  })

  it('衍生頂層分類與總數並管理建立／編輯 Dialog', () => {
    const expense = createFinanceCategory({ id: 1 })
    const child = createFinanceCategory({ id: 2, parent_id: 1 })
    const income = createFinanceCategory({ id: 3, category_type: 'income' })
    const state = createFlow([expense, child, income])

    expect(state.topLevelExpense.value).toEqual([expense])
    expect(state.topLevelIncome.value).toEqual([income])
    expect(state.totalCount.value).toBe(3)

    state.openCreate()
    expect(state.editingItem.value).toBeNull()
    state.openEdit(expense)
    expect(state.editingItem.value).toEqual(expense)
  })

  it('送出期間忽略重複建立，成功刷新並關閉 Dialog', async () => {
    const deferred = createDeferred<boolean>()
    mocks.createCategory.mockReturnValue(deferred.promise)
    const state = createFlow()
    state.openCreate()
    const payload = { name: '交通', category_type: 'expense' as const }

    const first = state.handleSubmit(payload)
    const second = state.handleSubmit(payload)

    expect(mocks.createCategory).toHaveBeenCalledTimes(1)
    deferred.resolve(true)
    await Promise.all([first, second])

    expect(mocks.fetchCategories).toHaveBeenCalledTimes(1)
    expect(state.showDialog.value).toBe(false)
    expect(state.isSubmitting.value).toBe(false)
  })

  it('L-097：提交後刷新期間另開編輯，舊提交收尾不關閉、不清掉新的 editor', async () => {
    const refresh = createDeferred<undefined>()
    mocks.fetchCategories.mockReturnValue(refresh.promise)
    const target = createFinanceCategory({ id: 5, name: '早餐' })
    const state = createFlow([target])
    state.openCreate()

    const submit = state.handleSubmit({ name: '交通', category_type: 'expense' as const })
    await Promise.resolve()
    state.showDialog.value = false // 使用者關閉原表單
    state.openEdit(target) // 再開另一個 editor
    state.showDialog.value = true
    refresh.resolve(undefined)
    await submit

    expect(state.showDialog.value).toBe(true)
    expect(state.editingItem.value).toEqual(target)
    expect(state.isSubmitting.value).toBe(false)
  })

  it('含子分類的分類直接擋下並提示先刪除子分類（後端有子分類時一律拒絕刪除）', async () => {
    const parent = createFinanceCategory({ id: 1, name: '餐飲' })
    const child = createFinanceCategory({ id: 2, parent_id: 1 })
    const state = createFlow([parent, child])

    await state.handleDelete(parent)

    expect(mocks.warning).toHaveBeenCalledWith('「餐飲」底下還有子分類，請先刪除子分類後再刪除')
    expect(mocks.confirm).not.toHaveBeenCalled()
    expect(mocks.deleteCategory).not.toHaveBeenCalled()
  })

  it.each(['cancel', 'close'] as const)('確認框 %s 時不刪除也不報錯', async (reason) => {
    mocks.confirm.mockRejectedValueOnce(reason)
    const state = createFlow()

    await state.handleDelete(createFinanceCategory())

    expect(mocks.deleteCategory).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
  })

  it('確認框發生非取消錯誤時不得靜默吞掉', async () => {
    const error = new Error('message box failed')
    mocks.confirm.mockRejectedValueOnce(error)
    const state = createFlow()

    await state.handleDelete(createFinanceCategory())

    expect(mocks.deleteCategory).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '刪除確認失敗')
  })
})
