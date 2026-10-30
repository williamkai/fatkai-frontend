import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, reactive, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { FinanceAccountMirrorRecord, FinanceGoalMirrorRecord } from '../offline/types'
import type { GoalItem } from '../types'
import { createFinanceGoal, createGoalPayload } from '../test/fixtures'
import { useFinanceGoals, type UseFinanceGoalsReturn } from './useFinanceGoals'

afterEach(async () => {
  vi.restoreAllMocks()
  await offlineDb.financeGoalMirror.clear()
  await offlineDb.financeAccountMirror.clear()
})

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
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  shouldUseLocalMirror: { value: false },
}))

vi.mock('@/offline/mode/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: mocks.shouldUseLocalMirror }),
}))
vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: { value: true } }),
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
    listAll: mocks.list,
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
    loadError: ref(false),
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
    // 本地優先讀取偏好（PWA standalone 等）另外在檔案底部的獨立 describe 覆蓋，這裡固定關閉。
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

describe('useFinanceGoals（已同步 + 本地優先讀取偏好開啟，例如 PWA standalone）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mocks.shouldUseLocalMirror.value = true
    await offlineDb.financeGoalMirror.clear()
    await offlineDb.financeAccountMirror.clear()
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

  it('讀取改走本地鏡像 liveQuery，不呼叫 useBaseList 的 fetchData', async () => {
    await offlineDb.financeGoalMirror.put(goalMirrorRow())
    const { state, unmount } = mountGoals(true)

    await waitUntil(() => state.list.value.length > 0)

    expect(state.list.value[0]?.name).toBe('同步後目標')
    expect(mocks.fetchData).not.toHaveBeenCalled()
    unmount()
  })

  it('pending_delete 的目標（已同步過但還沒真的推送刪除）不會出現在清單中', async () => {
    await offlineDb.financeGoalMirror.put(goalMirrorRow())
    await offlineDb.financeGoalMirror.put(
      goalMirrorRow({ clientUuid: 'g-deleted', syncStatus: 'pending_delete' }),
    )
    const { state, unmount } = mountGoals(true)

    await waitUntil(() => state.list.value.length > 0)

    expect(state.list.value).toHaveLength(1)
    expect(state.list.value[0]?.client_uuid).toBe('g-1')
    unmount()
  })

  it('新增成功後直接把 API 回應寫入本機鏡像，不打額外的重抓/同步 API', async () => {
    mocks.create.mockResolvedValue({
      result: true,
      data: createFinanceGoal({
        id: 9,
        client_uuid: 'server-created-1',
        linked_account_id: 7,
      }),
    })
    const { state, unmount } = mountGoals()

    // linked_account_id 要用本地帳戶的合成 id（見 mirrorToItem），不是伺服器 id 7；
    // createGoal 內部要先換回 7 才能打 API。
    await expect(
      state.createGoal({
        ...createGoalPayload(),
        linked_account_id: localIdFromClientUuid('acc-1'),
      }),
    ).resolves.toBe(true)

    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ linked_account_id: 7 }))
    const stored = await offlineDb.financeGoalMirror.get('server-created-1')
    expect(stored?.syncStatus).toBe('synced')
    expect(stored?.serverId).toBe(9)
    expect(stored?.linkedAccountClientUuid).toBe('acc-1')
    expect(mocks.fetchData).not.toHaveBeenCalled()
    unmount()
  })

  it('更新成功後直接把 API 回應寫入本機鏡像', async () => {
    await offlineDb.financeGoalMirror.put(goalMirrorRow({ clientUuid: 'g-9', serverId: 9 }))
    mocks.update.mockResolvedValue({
      result: true,
      data: createFinanceGoal({ id: 9, client_uuid: 'g-9', name: '新名稱', linked_account_id: 7 }),
    })
    const { state, unmount } = mountGoals()

    // list 給的是 clientUuid 雜湊出的合成 id（見 mirrorToItem），不是真正的伺服器 id 9，
    // updateGoal 內部要先換回 9 才能打 API。
    const localId = localIdFromClientUuid('g-9')
    await expect(state.updateGoal(localId, { name: '新名稱' })).resolves.toBe(true)

    expect(mocks.update).toHaveBeenCalledWith(9, { name: '新名稱' })
    expect((await offlineDb.financeGoalMirror.get('g-9'))?.name).toBe('新名稱')
    unmount()
  })

  it('刪除成功後直接從本機鏡像移除', async () => {
    await offlineDb.financeGoalMirror.put(goalMirrorRow({ clientUuid: 'g-9', serverId: 9 }))
    mocks.confirmAndDelete.mockImplementation(async (run: () => Promise<boolean | void>) => {
      await run()
      return true
    })
    const { state, unmount } = mountGoals()

    const localId = localIdFromClientUuid('g-9')
    await state.handleDelete(localId)

    expect(mocks.delete).toHaveBeenCalledWith(9)
    expect(await offlineDb.financeGoalMirror.get('g-9')).toBeUndefined()
    unmount()
  })

  it('更新／刪除時若合成 id 對應不到已同步的本地目標，不打 API', async () => {
    mocks.confirmAndDelete.mockImplementation(async (run: () => Promise<boolean | void>) => {
      await run()
      return true
    })
    const { state, unmount } = mountGoals()

    await expect(state.updateGoal(999999, { name: '新名稱' })).resolves.toBe(false)
    await state.handleDelete(999999)

    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.delete).not.toHaveBeenCalled()
    unmount()
  })
})

describe('useFinanceGoals 的本機 CRUD 與模式邊界', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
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
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, false)
    await offlineDb.financeAccountMirror.put(accountMirrorRow())
    mocks.confirmAndDelete.mockImplementation(
      async (run: () => Promise<boolean | void>): Promise<boolean> => (await run()) !== false,
    )
  })

  it('本機新增、更新、封存、刪除後持久資料與可見清單一致，且不呼叫 API', async () => {
    const { state, unmount } = mountGoals(true)
    const accountId = localIdFromClientUuid('acc-1')
    await expect(
      state.createGoal({
        name: '零錢目標',
        target_amount: '0.01',
        linked_account_id: accountId,
        target_date: '2026-12-31',
        note: '初始備註',
      }),
    ).resolves.toBe(true)
    const created = (await offlineDb.financeGoalMirror.toArray())[0]
    if (!created) throw new Error('Expected a persisted goal')
    const id = localIdFromClientUuid(created.clientUuid)
    expect(created).toMatchObject({
      targetAmount: 0.01,
      status: 'active',
      syncStatus: 'pending_create',
    })
    await waitUntil(() => state.goalsForBinding.value.length === 1)
    expect(state.goalsForBinding.value[0]).toMatchObject({
      current_amount: 1000,
      status: 'completed',
    })
    state.queryParams.status = undefined
    expect(state.list.value).toHaveLength(1)
    expect(state.loadError.value).toBe(false)
    expect(state.isLoading.value).toBe(false)

    await expect(
      state.updateGoal(id, {
        name: '大目標',
        target_amount: '2000',
        target_date: null,
        note: '',
      }),
    ).resolves.toBe(true)
    expect(await offlineDb.financeGoalMirror.get(created.clientUuid)).toMatchObject({
      name: '大目標',
      targetAmount: 2000,
      targetDate: null,
      note: '',
    })
    await expect(state.updateGoal(id, { name: '只改名字' })).resolves.toBe(true)
    expect((await offlineDb.financeGoalMirror.get(created.clientUuid))?.targetAmount).toBe(2000)
    await expect(state.archiveGoal(id)).resolves.toBe(true)
    await waitUntil(() => state.list.value[0]?.status === 'archived')
    await state.handleDelete(id)
    await waitUntil(() => state.goalsForBinding.value.length === 0)
    expect(await offlineDb.financeGoalMirror.get(created.clientUuid)).toBeUndefined()
    expect(mocks.success).toHaveBeenCalledWith('目標已結束並封存（本機儲存，未同步）')
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.delete).not.toHaveBeenCalled()
    unmount()
  })

  it('本機建立時拒絕不存在、封存、負債與已被占用的帳戶', async () => {
    const { state, unmount } = mountGoals()
    const payload = { ...createGoalPayload(), linked_account_id: localIdFromClientUuid('acc-1') }
    await expect(state.createGoal({ ...payload, linked_account_id: -999 })).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('找不到該帳戶')
    await offlineDb.financeAccountMirror.update('acc-1', { isClosed: true })
    await expect(state.createGoal(payload)).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('已封存的帳戶不可綁定財務目標')
    await offlineDb.financeAccountMirror.update('acc-1', {
      isClosed: false,
      accountNature: 'liability',
    })
    await expect(state.createGoal(payload)).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('負債型帳戶（信用卡/貸款）不可綁定財務目標')
    await offlineDb.financeAccountMirror.update('acc-1', { accountNature: 'asset' })
    await offlineDb.financeGoalMirror.put(goalMirrorRow())
    await expect(state.createGoal(payload)).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('此帳戶已有未封存的財務目標，請先封存後再操作')
    expect(await offlineDb.financeGoalMirror.count()).toBe(1)
    unmount()
  })

  it('換綁帳戶後重新推導進度，封存後重新啟用仍檢查帳戶可綁定性', async () => {
    await offlineDb.financeGoalMirror.put(goalMirrorRow({ status: 'archived' }))
    await offlineDb.financeAccountMirror.put(
      accountMirrorRow({ clientUuid: 'acc-2', currentBalance: 50000 }),
    )
    const { state, unmount } = mountGoals()
    const id = localIdFromClientUuid('g-1')
    await expect(state.updateGoal(id, { linked_account_id: -999 })).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('找不到該帳戶')
    await expect(
      state.updateGoal(id, { linked_account_id: localIdFromClientUuid('acc-2'), status: 'active' }),
    ).resolves.toBe(true)
    await waitUntil(() => state.goalsForBinding.value[0]?.status === 'completed')
    expect(state.goalsForBinding.value[0]?.linked_account_id).toBe(localIdFromClientUuid('acc-2'))
    await state.archiveGoal(id)
    await offlineDb.financeAccountMirror.update('acc-2', { isClosed: true })
    await expect(state.updateGoal(id, { status: 'active' })).resolves.toBe(false)
    expect((await offlineDb.financeGoalMirror.get('g-1'))?.status).toBe('archived')
    unmount()
  })

  it('遺失目標回傳失敗；遺失連結帳戶的目標不顯示也無法更新', async () => {
    await offlineDb.financeGoalMirror.put(goalMirrorRow({ linkedAccountClientUuid: 'missing' }))
    const { state, unmount } = mountGoals()
    await expect(state.updateGoal(-999, { name: '不存在' })).resolves.toBe(false)
    await expect(state.archiveGoal(-999)).resolves.toBe(false)
    await state.handleDelete(-999)
    expect(mocks.confirmAndDelete).not.toHaveBeenCalled()
    await expect(state.updateGoal(localIdFromClientUuid('g-1'), { name: '缺帳戶' })).resolves.toBe(
      false,
    )
    expect(mocks.error).toHaveBeenLastCalledWith('找不到該帳戶')
    await waitUntil(() => !state.isLoading.value)
    expect(state.goalsForBinding.value).toEqual([])
    unmount()
  })

  it('本機儲存非 Error 失敗也提供操作專屬回饋', async () => {
    await offlineDb.financeGoalMirror.put(goalMirrorRow())
    const { state, unmount } = mountGoals()
    vi.spyOn(offlineDb.financeGoalMirror, 'put').mockRejectedValueOnce('storage failed')
    await expect(state.updateGoal(localIdFromClientUuid('g-1'), { name: '未存入' })).resolves.toBe(
      false,
    )
    expect(mocks.error).toHaveBeenLastCalledWith('目標更新失敗')
    await offlineDb.financeGoalMirror.clear()
    vi.spyOn(offlineDb.financeGoalMirror, 'put').mockRejectedValueOnce('storage failed')
    await expect(
      state.createGoal({
        ...createGoalPayload(),
        linked_account_id: localIdFromClientUuid('acc-1'),
      }),
    ).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('目標新增失敗')
    unmount()
  })

  it('鏡像模式換綁、封存使用伺服器 ID，未同步帳戶與目標不發送 API', async () => {
    mocks.shouldUseLocalMirror.value = true
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    await offlineDb.financeGoalMirror.put(goalMirrorRow())
    const archived = createFinanceGoal({
      id: 5,
      client_uuid: 'g-1',
      linked_account_id: 7,
      status: 'archived',
    })
    mocks.update.mockResolvedValue({ result: true, data: archived })
    const { state, unmount } = mountGoals()
    const id = localIdFromClientUuid('g-1')
    await expect(
      state.updateGoal(id, { linked_account_id: localIdFromClientUuid('acc-1') }),
    ).resolves.toBe(true)
    expect(mocks.update).toHaveBeenCalledWith(5, { linked_account_id: 7 })
    await expect(state.archiveGoal(id)).resolves.toBe(true)
    expect(await offlineDb.financeGoalMirror.get('g-1')).toMatchObject({
      status: 'archived',
      syncStatus: 'synced',
    })
    mocks.update.mockClear()
    await offlineDb.financeAccountMirror.update('acc-1', { serverId: null })
    await expect(
      state.createGoal({
        ...createGoalPayload(),
        linked_account_id: localIdFromClientUuid('acc-1'),
      }),
    ).resolves.toBe(false)
    await expect(
      state.updateGoal(id, { linked_account_id: localIdFromClientUuid('acc-1') }),
    ).resolves.toBe(false)
    await expect(state.updateGoal(id, { linked_account_id: -999 })).resolves.toBe(false)
    await expect(state.archiveGoal(-999)).resolves.toBe(false)
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.create).not.toHaveBeenCalled()
    unmount()
  })

  it('線上例外、空錯誤文案與綁定載入失敗各由正確 owner 回饋', async () => {
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    const { state, unmount } = mountGoals()
    const error = new Error('offline')
    mocks.create.mockRejectedValueOnce(error)
    mocks.update.mockRejectedValueOnce(error)
    mocks.list.mockRejectedValueOnce(error)
    await expect(state.createGoal(createGoalPayload())).resolves.toBe(false)
    await expect(state.updateGoal(5, { name: '更新' })).resolves.toBe(false)
    await state.fetchGoalsForBinding()
    expect(mocks.showComposableApiErrorToast.mock.calls).toEqual([
      [error, '目標新增失敗'],
      [error, '目標更新失敗'],
      [error, '目標綁定資料載入失敗'],
    ])
    mocks.create.mockResolvedValueOnce({ result: false })
    mocks.update.mockResolvedValue({ result: false })
    mocks.delete.mockResolvedValueOnce({ result: false })
    await state.createGoal(createGoalPayload())
    await state.updateGoal(5, {})
    await state.archiveGoal(5)
    await state.handleDelete(5)
    expect(mocks.error.mock.calls.map((call: unknown[]) => call[0])).toEqual([
      '目標新增失敗',
      '目標更新失敗',
      '封存目標失敗',
      '刪除失敗',
    ])
    const options = mocks.confirmAndDelete.mock.calls[0]?.[1] as {
      onError: (error: unknown) => void
    }
    options.onError(error)
    expect(mocks.showComposableApiErrorToast).toHaveBeenLastCalledWith(error, '刪除失敗')
    unmount()
  })
})
