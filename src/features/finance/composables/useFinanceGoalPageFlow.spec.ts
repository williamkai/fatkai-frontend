import { nextTick, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GoalItem } from '../types'
import { createFinanceAccount, createFinanceGoal, createGoalPayload } from '../test/fixtures'
import { useFinanceGoalPageFlow, type UseFinanceGoalPageFlowReturn } from './useFinanceGoalPageFlow'

const mocks = vi.hoisted(() => ({
  archiveGoal: vi.fn(),
  createGoal: vi.fn(),
  fetchData: vi.fn(),
  handleDelete: vi.fn(),
  updateGoal: vi.fn(),
  useFinanceAccounts: vi.fn(),
  useFinanceGoals: vi.fn(),
}))

vi.mock('./useFinanceAccounts', () => ({
  useFinanceAccounts: mocks.useFinanceAccounts,
}))

vi.mock('./useFinanceGoals', () => ({
  useFinanceGoals: mocks.useFinanceGoals,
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

function createFlow(goals: GoalItem[] = [createFinanceGoal()]): UseFinanceGoalPageFlowReturn {
  mocks.useFinanceGoals.mockReturnValue({
    archiveGoal: mocks.archiveGoal,
    createGoal: mocks.createGoal,
    fetchData: mocks.fetchData,
    fetchGoalsForBinding: vi.fn(),
    goalsForBinding: ref(goals),
    handleDelete: mocks.handleDelete,
    isLoading: ref(false),
    list: ref(goals),
    queryParams: reactive({ status: 'active', page: 1, per_page: 100 }),
    updateGoal: mocks.updateGoal,
  })
  mocks.useFinanceAccounts.mockReturnValue({
    bookableAccounts: ref([]),
    closeAccount: vi.fn(),
    createAccount: vi.fn(),
    createChildAccountWithTransfer: vi.fn(),
    fetchData: vi.fn(),
    isLoading: ref(false),
    leafAccounts: ref([]),
    list: ref([createFinanceAccount()]),
    updateAccount: vi.fn(),
  })
  return useFinanceGoalPageFlow()
}

describe('useFinanceGoalPageFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.archiveGoal.mockResolvedValue(true)
    mocks.createGoal.mockResolvedValue(true)
    mocks.fetchData.mockResolvedValue(undefined)
    mocks.updateGoal.mockResolvedValue(true)
  })

  it('計算平均進度並提供固定狀態選項', () => {
    const state = createFlow([
      createFinanceGoal({ id: 1, progress_percentage: 25 }),
      createFinanceGoal({ id: 2, progress_percentage: 50 }),
    ])

    expect(state.totalProgress.value).toBe(38)
    expect(state.statusFilterOptions.map((option) => option.value)).toEqual([
      'active',
      'completed',
      'archived',
    ])
  })

  it('狀態篩選同步查詢並重新載入，空值會移除 status', async () => {
    const state = createFlow()

    state.selectedStatus.value = 'completed'
    await nextTick()
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)

    state.selectedStatus.value = ''
    await nextTick()
    expect(mocks.fetchData).toHaveBeenCalledTimes(2)
  })

  it('送出期間忽略重複建立並在成功後關閉 Dialog', async () => {
    const deferred = createDeferred<boolean>()
    mocks.createGoal.mockReturnValue(deferred.promise)
    const state = createFlow()
    state.openCreate()
    const payload = createGoalPayload()

    const first = state.handleSubmit(payload)
    const second = state.handleSubmit(payload)

    expect(mocks.createGoal).toHaveBeenCalledTimes(1)
    deferred.resolve(true)
    await Promise.all([first, second])

    expect(state.showDialog.value).toBe(false)
    expect(state.editingItem.value).toBeNull()
    expect(state.isSubmitting.value).toBe(false)
  })

  it('封存期間忽略重複操作並公開目前處理中的 goal ID', async () => {
    const deferred = createDeferred<boolean>()
    mocks.archiveGoal.mockReturnValue(deferred.promise)
    const goal = createFinanceGoal({ id: 8 })
    const state = createFlow([goal])

    const first = state.handleArchive(goal)
    const second = state.handleArchive(goal)

    expect(mocks.archiveGoal).toHaveBeenCalledTimes(1)
    expect(state.archivingGoalId.value).toBe(8)
    deferred.resolve(true)
    await Promise.all([first, second])

    expect(state.archivingGoalId.value).toBeNull()
  })
})
