import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, reactive, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { BudgetItem, BudgetSummaryRead } from '../types'
import { createBudgetPayload, createBudgetSummary, createFinanceBudget } from '../test/fixtures'
import { useFinanceBudgets, type UseFinanceBudgetsReturn } from './useFinanceBudgets'

const mocks = vi.hoisted(() => ({
  baseDelete: vi.fn(),
  create: vi.fn(),
  error: vi.fn(),
  fetchData: vi.fn(),
  listActiveSummaries: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
  useBaseList: vi.fn(),
}))

vi.mock('@/core/offline/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: { value: false } }),
}))

vi.mock('@/composables/useBaseList', () => ({
  useBaseList: mocks.useBaseList,
}))

vi.mock('../api', () => ({
  financeBudgetAPI: {
    create: mocks.create,
    delete: vi.fn(),
    list: vi.fn(),
    listActiveSummaries: mocks.listActiveSummaries,
    update: mocks.update,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
  },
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

interface MountedBudgets {
  state: UseFinanceBudgetsReturn
  list: Ref<BudgetItem[]>
  unmount: () => void
}

function mountBudgets(fetchListOnMount = false): MountedBudgets {
  const list = ref<BudgetItem[]>([createFinanceBudget()])
  mocks.useBaseList.mockReturnValue({
    fetchData: mocks.fetchData,
    handleDelete: mocks.baseDelete,
    isLoading: ref(false),
    list,
    queryParams: reactive({ page: 1, per_page: 100 }),
  })
  let captured: UseFinanceBudgetsReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFinanceBudgets({ fetchListOnMount })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Finance Budgets composable was not created')
  return { state: captured, list, unmount: () => wrapper.unmount() }
}

describe('useFinanceBudgets', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    // 這份測試專門測「已同步」路徑（既有 useBaseList 行為）；Local-Only 分支另有 offline/ 底下的測試覆蓋。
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
    mocks.baseDelete.mockResolvedValue(undefined)
    mocks.create.mockResolvedValue({ result: true, data: createFinanceBudget() })
    mocks.fetchData.mockResolvedValue(undefined)
    mocks.listActiveSummaries.mockResolvedValue({
      result: true,
      data: [createBudgetSummary()],
    })
    mocks.update.mockResolvedValue({ result: true, data: createFinanceBudget() })
  })

  it('只在明確啟用時掛載載入，列表更新後刷新摘要', async () => {
    const { list, unmount } = mountBudgets(true)
    await flushPromises()

    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    expect(mocks.listActiveSummaries).not.toHaveBeenCalled()

    list.value = [...list.value, createFinanceBudget({ id: 6 })]
    await flushPromises()

    expect(mocks.listActiveSummaries).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('摘要採 latest-wins 且只由最新請求控制 loading', async () => {
    const older = createDeferred<{ result: boolean; data: BudgetSummaryRead[] }>()
    const newer = createDeferred<{ result: boolean; data: BudgetSummaryRead[] }>()
    mocks.listActiveSummaries.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
    const { state, unmount } = mountBudgets()

    const first = state.fetchSummaries()
    const second = state.fetchSummaries()
    const newestSummary = createBudgetSummary({ total_spent: 9000 })
    newer.resolve({ result: true, data: [newestSummary] })
    await second

    expect(state.summaries.value).toEqual([newestSummary])
    expect(state.isSummaryLoading.value).toBe(false)

    older.resolve({ result: true, data: [createBudgetSummary({ total_spent: 1000 })] })
    await first

    expect(state.summaries.value).toEqual([newestSummary])
    unmount()
  })

  it('只有最新摘要錯誤會顯示 fallback 並清除 loading', async () => {
    const stale = createDeferred<{ result: boolean; data: BudgetSummaryRead[] }>()
    const latest = createDeferred<{ result: boolean; data: BudgetSummaryRead[] }>()
    mocks.listActiveSummaries.mockReturnValueOnce(stale.promise).mockReturnValueOnce(latest.promise)
    const { state, unmount } = mountBudgets()

    const first = state.fetchSummaries()
    const second = state.fetchSummaries()
    stale.reject(new Error('stale'))
    await first
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    expect(state.isSummaryLoading.value).toBe(true)

    const error = new Error('latest')
    latest.reject(error)
    await second

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '預算摘要載入失敗')
    expect(state.isSummaryLoading.value).toBe(false)
    unmount()
  })

  it('新增與更新成功後刷新列表，失敗時保留正確 fallback', async () => {
    const { state, unmount } = mountBudgets()
    const payload = createBudgetPayload()

    await expect(state.createBudget(payload)).resolves.toBe(true)
    await expect(state.updateBudget(5, { name: '新版預算' })).resolves.toBe(true)

    expect(mocks.success).toHaveBeenNthCalledWith(1, '預算新增成功')
    expect(mocks.success).toHaveBeenNthCalledWith(2, '預算更新成功')
    expect(mocks.fetchData).toHaveBeenCalledTimes(2)

    const error = new Error('create failed')
    mocks.create.mockRejectedValueOnce(error)
    await expect(state.createBudget(payload)).resolves.toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '預算新增失敗')
    unmount()
  })

  it('刪除委派 useBaseList 並維持單一錯誤回饋 owner', async () => {
    const { state, unmount } = mountBudgets()
    const error = new Error('delete failed')

    await state.handleDelete(5)

    expect(mocks.baseDelete).toHaveBeenCalledWith(5, '確定要刪除此預算嗎？', expect.any(Function))
    const onError = mocks.baseDelete.mock.calls[0]?.[2] as
      | ((caughtError: unknown) => void)
      | undefined
    onError?.(error)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '刪除失敗')
    unmount()
  })

  it('新增與更新的 result=false 不刷新列表且顯示業務錯誤', async () => {
    const failed = { result: false, message: '預算期間重疊', data: null }
    mocks.create.mockResolvedValueOnce(failed)
    mocks.update.mockResolvedValueOnce(failed)
    const { state, unmount } = mountBudgets()

    await expect(state.createBudget(createBudgetPayload())).resolves.toBe(false)
    await expect(state.updateBudget(5, { name: '新版預算' })).resolves.toBe(false)

    expect(mocks.error).toHaveBeenCalledTimes(2)
    expect(mocks.error).toHaveBeenCalledWith('預算期間重疊')
    expect(mocks.fetchData).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })
})
