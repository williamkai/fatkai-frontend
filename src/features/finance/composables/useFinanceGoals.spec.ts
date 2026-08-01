import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { GoalItem } from '../types'
import { createFinanceGoal, createGoalPayload } from '../test/fixtures'
import { useFinanceGoals, type UseFinanceGoalsReturn } from './useFinanceGoals'

const mocks = vi.hoisted(() => ({
  confirmAndDelete: vi.fn(),
  create: vi.fn(),
  delete: vi.fn(),
  error: vi.fn(),
  fetchData: vi.fn(),
  list: vi.fn(),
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

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('../api', () => ({
  financeGoalAPI: {
    create: mocks.create,
    delete: mocks.delete,
    list: mocks.list,
    update: mocks.update,
  },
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

function mountGoals(fetchListOnMount = false): {
  state: UseFinanceGoalsReturn
  unmount: () => void
} {
  mocks.useBaseList.mockReturnValue({
    fetchData: mocks.fetchData,
    isLoading: ref(false),
    list: ref([createFinanceGoal()]),
    queryParams: reactive({ status: 'active', page: 1, per_page: 100 }),
  })
  let captured: UseFinanceGoalsReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFinanceGoals({ fetchListOnMount })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Finance Goals composable was not created')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useFinanceGoals', () => {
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
    mocks.confirmAndDelete.mockResolvedValue(true)
    mocks.create.mockResolvedValue({ result: true, data: createFinanceGoal() })
    mocks.delete.mockResolvedValue({ result: true, data: undefined })
    mocks.fetchData.mockResolvedValue(undefined)
    mocks.list.mockResolvedValue({
      result: true,
      data: { items: [createFinanceGoal()], total: 1 },
    })
    mocks.update.mockResolvedValue({ result: true, data: createFinanceGoal() })
  })

  it('啟用掛載載入時同時取得目前列表與全部綁定目標', async () => {
    const { state, unmount } = mountGoals(true)
    await flushPromises()

    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    expect(mocks.list).toHaveBeenCalledWith()
    expect(state.goalsForBinding.value).toHaveLength(1)
    unmount()
  })

  it('綁定清單採 latest-wins 並忽略舊錯誤', async () => {
    const older = createDeferred<{
      result: boolean
      data: { items: GoalItem[]; total: number }
    }>()
    const newer = createDeferred<{
      result: boolean
      data: { items: GoalItem[]; total: number }
    }>()
    mocks.list.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
    const { state, unmount } = mountGoals()

    const first = state.fetchGoalsForBinding()
    const second = state.fetchGoalsForBinding()
    const newest = createFinanceGoal({ id: 9 })
    newer.resolve({ result: true, data: { items: [newest], total: 1 } })
    await second
    older.reject(new Error('stale'))
    await first

    expect(state.goalsForBinding.value).toEqual([newest])
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('新增、更新與封存成功都刷新列表及綁定資料', async () => {
    const { state, unmount } = mountGoals()
    const payload = createGoalPayload()

    await expect(state.createGoal(payload)).resolves.toBe(true)
    await expect(state.updateGoal(8, { name: '日本旅遊' })).resolves.toBe(true)
    await expect(state.archiveGoal(8)).resolves.toBe(true)

    expect(mocks.create).toHaveBeenCalledWith(payload)
    expect(mocks.update).toHaveBeenNthCalledWith(1, 8, { name: '日本旅遊' })
    expect(mocks.update).toHaveBeenNthCalledWith(2, 8, { status: 'archived' })
    expect(mocks.fetchData).toHaveBeenCalledTimes(3)
    expect(mocks.list).toHaveBeenCalledTimes(3)
    expect(mocks.success).toHaveBeenNthCalledWith(1, '目標新增成功')
    expect(mocks.success).toHaveBeenNthCalledWith(3, '目標已結束並封存')
    unmount()
  })

  it('mutation 失敗回傳 false 並保留操作專屬 fallback', async () => {
    const error = new Error('archive failed')
    mocks.update.mockRejectedValueOnce(error)
    const { state, unmount } = mountGoals()

    await expect(state.archiveGoal(8)).resolves.toBe(false)

    expect(mocks.fetchData).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '封存目標失敗')
    unmount()
  })

  it('刪除委派共用確認流程並在成功後刷新兩份資料', async () => {
    mocks.confirmAndDelete.mockImplementationOnce(
      async (
        run: () => Promise<boolean | void>,
        options: { afterSuccess?: () => void | Promise<void> },
      ): Promise<boolean> => {
        await run()
        await options.afterSuccess?.()
        return true
      },
    )
    const { state, unmount } = mountGoals()

    await state.handleDelete(8)

    expect(mocks.delete).toHaveBeenCalledWith(8)
    expect(mocks.confirmAndDelete).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        message: '確定要刪除此儲蓄目標嗎？',
        successMessage: '目標已刪除',
      }),
    )
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    expect(mocks.list).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('新增、更新、封存與刪除的 result=false 均不刷新成功資料', async () => {
    const failed = { result: false, message: '目標規則拒絕', data: null }
    mocks.create.mockResolvedValueOnce(failed)
    mocks.update.mockResolvedValueOnce(failed).mockResolvedValueOnce(failed)
    mocks.delete.mockResolvedValueOnce(failed)
    mocks.confirmAndDelete.mockImplementationOnce(
      async (run: () => Promise<boolean | void>): Promise<boolean> => (await run()) !== false,
    )
    const { state, unmount } = mountGoals()

    await expect(state.createGoal(createGoalPayload())).resolves.toBe(false)
    await expect(state.updateGoal(8, { name: '新目標' })).resolves.toBe(false)
    await expect(state.archiveGoal(8)).resolves.toBe(false)
    await state.handleDelete(8)

    expect(mocks.error).toHaveBeenCalledTimes(4)
    expect(mocks.error).toHaveBeenCalledWith('目標規則拒絕')
    expect(mocks.fetchData).not.toHaveBeenCalled()
    expect(mocks.list).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })
})
