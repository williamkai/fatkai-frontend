import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, reactive, ref, type Ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { FinanceBudgetMirrorRecord, FinanceCategoryMirrorRecord } from '../offline/types'
import type { BudgetItem, BudgetSummaryRead } from '../types'
import { createBudgetPayload, createBudgetSummary, createFinanceBudget } from '../test/fixtures'
import { ensureSeeded } from '../offline/categoryRepository'
import { useFinanceBudgets, type UseFinanceBudgetsReturn } from './useFinanceBudgets'

afterEach(async () => {
  vi.restoreAllMocks()
  await offlineDb.financeBudgetMirror.clear()
  await offlineDb.financeCategoryMirror.clear()
  await offlineDb.financeTransactionMirror.clear()
})

const mocks = vi.hoisted(() => ({
  confirmAndDelete: vi.fn(),
  create: vi.fn(),
  delete: vi.fn(),
  error: vi.fn(),
  fetchData: vi.fn(),
  listActiveSummaries: vi.fn(),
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

vi.mock('../api', () => ({
  financeBudgetAPI: {
    create: mocks.create,
    delete: mocks.delete,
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

function categoryMirrorRow(
  overrides: Partial<FinanceCategoryMirrorRecord> = {},
): FinanceCategoryMirrorRecord {
  return {
    clientUuid: 'cat-1',
    serverId: 3,
    name: '餐飲',
    categoryType: 'expense',
    icon: null,
    color: null,
    isSystem: false,
    syncStatus: 'synced',
    sortOrder: 0,
    parentServerId: null,
    parentClientUuid: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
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
    items: [{ categoryClientUuid: 'cat-1', limitAmount: 3000 }],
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
    isLoading: ref(false),
    loadError: ref(false),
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
    mocks.create.mockResolvedValue({ result: true, data: createFinanceBudget() })
    mocks.delete.mockResolvedValue({ result: true, data: true })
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

    expect(mocks.update).toHaveBeenCalledWith(5, { name: '新版預算' })
    expect(mocks.success).toHaveBeenNthCalledWith(1, '預算新增成功')
    expect(mocks.success).toHaveBeenNthCalledWith(2, '預算更新成功')
    expect(mocks.fetchData).toHaveBeenCalledTimes(2)

    const error = new Error('create failed')
    mocks.create.mockRejectedValueOnce(error)
    await expect(state.createBudget(payload)).resolves.toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '預算新增失敗')
    unmount()
  })

  it('刪除透過 confirmAndDelete 執行，成功後刷新列表並維持單一錯誤回饋 owner', async () => {
    mocks.confirmAndDelete.mockImplementation(async (run: () => Promise<boolean | void>) => {
      await run()
      return true
    })
    const { state, unmount } = mountBudgets()

    await state.handleDelete(5)

    expect(mocks.confirmAndDelete).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ message: '確定要刪除此預算嗎？', onError: expect.any(Function) }),
    )
    expect(mocks.delete).toHaveBeenCalledWith(5)
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)

    const error = new Error('delete failed')
    const onError = mocks.confirmAndDelete.mock.calls[0]?.[1]?.onError as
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

describe('useFinanceBudgets（已同步 + 本地優先讀取偏好開啟，例如 PWA standalone）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mocks.shouldUseLocalMirror.value = true
    mocks.confirmAndDelete.mockImplementation(async (run: () => Promise<boolean | void>) => {
      await run()
      return true
    })
    await offlineDb.financeBudgetMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
    await offlineDb.financeCategoryMirror.put(categoryMirrorRow())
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
    await offlineDb.financeBudgetMirror.put(budgetMirrorRow())
    const { state, unmount } = mountBudgets(true)

    await waitUntil(() => state.list.value.length > 0)

    expect(state.list.value[0]?.name).toBe('同步後預算')
    expect(mocks.fetchData).not.toHaveBeenCalled()
    unmount()
  })

  it('pending_delete 的預算（已同步過但還沒真的推送刪除）不會出現在清單中', async () => {
    await offlineDb.financeBudgetMirror.put(budgetMirrorRow())
    await offlineDb.financeBudgetMirror.put(
      budgetMirrorRow({ clientUuid: 'b-deleted', syncStatus: 'pending_delete' }),
    )
    const { state, unmount } = mountBudgets(true)

    await waitUntil(() => state.list.value.length > 0)

    expect(state.list.value).toHaveLength(1)
    expect(state.list.value[0]?.client_uuid).toBe('b-1')
    unmount()
  })

  it('分類表為空時 liveQuery 不寫入，改由訂閱前種子分類，不出現本機讀取失敗', async () => {
    await offlineDb.financeBudgetMirror.put(budgetMirrorRow({ clientUuid: 'b-1' }))
    const { state, unmount } = mountBudgets(true)

    await waitUntil(() => state.list.value.length === 1)

    expect(await offlineDb.financeCategoryMirror.count()).toBeGreaterThan(0)
    expect(mocks.error).not.toHaveBeenCalled()
    unmount()
  })

  it('分類改名會刷新多個預算摘要，且同一輪只讀一次分類清單', async () => {
    await offlineDb.financeCategoryMirror.put(categoryMirrorRow({ isSystem: true }))
    await offlineDb.financeBudgetMirror.bulkPut([
      budgetMirrorRow({ clientUuid: 'b-1' }),
      budgetMirrorRow({ clientUuid: 'b-2' }),
      budgetMirrorRow({ clientUuid: 'b-3' }),
    ])
    // 種子檢查以模組層級的 promise 串行化；先等前一個測試留下的流程結束，
    // 否則這次掛載會沿用它而少讀一次分類表，讀取次數就跟著執行時機變動。
    await ensureSeeded()
    const categoriesRead = vi.spyOn(offlineDb.financeCategoryMirror, 'toArray')
    const { state, unmount } = mountBudgets(true)

    await waitUntil(() => state.summaries.value.length === 3)
    expect(categoriesRead).toHaveBeenCalledTimes(2)
    expect(state.summaries.value[0]?.items[0]?.category.name).toBe('餐飲')

    await offlineDb.financeCategoryMirror.update('cat-1', { name: '日常飲食' })
    await waitUntil(() => state.summaries.value[0]?.items[0]?.category.name === '日常飲食')

    expect(categoriesRead).toHaveBeenCalledTimes(3)
    unmount()
  })

  it('新增成功後直接把 API 回應寫入本機鏡像，不打額外的重抓/同步 API', async () => {
    mocks.create.mockResolvedValue({
      result: true,
      data: createFinanceBudget({
        id: 9,
        client_uuid: 'server-created-1',
        items: [
          {
            id: 3,
            category_id: 3,
            category: { id: 3, name: '餐飲', icon: null, color: null },
            limit_amount: 3000,
          },
        ],
      }),
    })
    const { state, unmount } = mountBudgets()

    // 畫面上的分類 id 是 clientUuid 雜湊出的合成 id（見分類 mirrorToItem），打 API 前會換成伺服器 id 3
    const payload = createBudgetPayload()
    payload.items = [{ category_id: localIdFromClientUuid('cat-1'), limit_amount: '8000' }]
    await expect(state.createBudget(payload)).resolves.toBe(true)
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ items: [{ category_id: 3, limit_amount: '8000' }] }),
    )

    const stored = await offlineDb.financeBudgetMirror.get('server-created-1')
    expect(stored?.syncStatus).toBe('synced')
    expect(stored?.serverId).toBe(9)
    expect(mocks.fetchData).not.toHaveBeenCalled()
    unmount()
  })

  it('新增預算時分類尚未同步（無伺服器 id）：不打 API 並提示', async () => {
    await offlineDb.financeCategoryMirror.put(
      categoryMirrorRow({ clientUuid: 'cat-new', serverId: null, syncStatus: 'pending_create' }),
    )
    const { state, unmount } = mountBudgets()
    const payload = createBudgetPayload()
    payload.items = [{ category_id: localIdFromClientUuid('cat-new'), limit_amount: '8000' }]

    await expect(state.createBudget(payload)).resolves.toBe(false)

    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining('尚未完成同步'))
    unmount()
  })

  it('更新預算明細時同樣把合成分類 id 換成伺服器 id', async () => {
    await offlineDb.financeBudgetMirror.put(budgetMirrorRow({ clientUuid: 'b-9', serverId: 9 }))
    mocks.update.mockResolvedValue({
      result: true,
      data: createFinanceBudget({ id: 9, client_uuid: 'b-9', items: [] }),
    })
    const { state, unmount } = mountBudgets()

    await state.updateBudget(localIdFromClientUuid('b-9'), {
      items: [{ category_id: localIdFromClientUuid('cat-1'), limit_amount: '5000' }],
    })

    expect(mocks.update).toHaveBeenCalledWith(9, {
      items: [{ category_id: 3, limit_amount: '5000' }],
    })
    unmount()
  })

  it('更新成功後直接把 API 回應寫入本機鏡像', async () => {
    await offlineDb.financeBudgetMirror.put(budgetMirrorRow({ clientUuid: 'b-9', serverId: 9 }))
    mocks.update.mockResolvedValue({
      result: true,
      data: createFinanceBudget({
        id: 9,
        client_uuid: 'b-9',
        name: '新名稱',
        items: [
          {
            id: 3,
            category_id: 3,
            category: { id: 3, name: '餐飲', icon: null, color: null },
            limit_amount: 3000,
          },
        ],
      }),
    })
    const { state, unmount } = mountBudgets()

    // list 給的是 clientUuid 雜湊出的合成 id（見 mirrorToItem），不是真正的伺服器 id 9，
    // updateBudget 內部要先換回 9 才能打 API。
    const localId = localIdFromClientUuid('b-9')
    await expect(state.updateBudget(localId, { name: '新名稱' })).resolves.toBe(true)

    expect(mocks.update).toHaveBeenCalledWith(9, { name: '新名稱' })
    expect((await offlineDb.financeBudgetMirror.get('b-9'))?.name).toBe('新名稱')
    unmount()
  })

  it('刪除成功後直接從本機鏡像移除', async () => {
    await offlineDb.financeBudgetMirror.put(budgetMirrorRow({ clientUuid: 'b-9', serverId: 9 }))
    const { state, unmount } = mountBudgets()

    const localId = localIdFromClientUuid('b-9')
    await state.handleDelete(localId)

    expect(mocks.delete).toHaveBeenCalledWith(9)
    expect(await offlineDb.financeBudgetMirror.get('b-9')).toBeUndefined()
    unmount()
  })

  it('更新／刪除時若合成 id 對應不到已同步的本地預算，不打 API', async () => {
    const { state, unmount } = mountBudgets()

    await expect(state.updateBudget(999999, { name: '新名稱' })).resolves.toBe(false)
    await state.handleDelete(999999)

    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.delete).not.toHaveBeenCalled()
    unmount()
  })
})

describe('useFinanceBudgets 的本機 CRUD 與預算邊界', () => {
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
    await offlineDb.financeCategoryMirror.put(categoryMirrorRow({ isSystem: true }))
    mocks.confirmAndDelete.mockImplementation(
      async (run: () => Promise<boolean | void>): Promise<boolean> => (await run()) !== false,
    )
  })

  it('本機預設月預算無總上限，更新可保留、設定與清除總上限及明細', async () => {
    const { state, unmount } = mountBudgets(true)
    await expect(state.createBudget({ name: '月預算' })).resolves.toBe(true)
    const row = (await offlineDb.financeBudgetMirror.toArray())[0]
    if (!row) throw new Error('Expected a persisted budget')
    expect(row).toMatchObject({
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: null,
      isActive: true,
      items: [],
      syncStatus: 'pending_create',
    })
    const id = localIdFromClientUuid(row.clientUuid)
    await expect(
      state.updateBudget(id, {
        name: '日常',
        billing_start_day: 31,
        total_limit_amount: '1000.25',
        items: [{ category_id: localIdFromClientUuid('cat-1'), limit_amount: '0.01' }],
      }),
    ).resolves.toBe(true)
    expect(await offlineDb.financeBudgetMirror.get(row.clientUuid)).toMatchObject({
      name: '日常',
      billingStartDay: 31,
      totalLimitAmount: 1000.25,
      items: [{ categoryClientUuid: 'cat-1', limitAmount: 0.01 }],
    })
    await expect(state.updateBudget(id, { name: '只改名' })).resolves.toBe(true)
    expect((await offlineDb.financeBudgetMirror.get(row.clientUuid))?.totalLimitAmount).toBe(
      1000.25,
    )
    await expect(
      state.updateBudget(id, { total_limit_amount: null, items: [], is_active: false }),
    ).resolves.toBe(true)
    await waitUntil(() => state.list.value[0]?.is_active === false)
    expect(state.list.value[0]).toMatchObject({ total_limit_amount: null, items: [] })
    expect(state.summaries.value).toEqual([])
    expect(state.isLoading.value).toBe(false)
    expect(state.isSummaryLoading.value).toBe(false)
    expect(state.loadError.value).toBe(false)
    await state.fetchSummaries()
    await state.handleDelete(id)
    await waitUntil(() => state.list.value.length === 0)
    expect(await offlineDb.financeBudgetMirror.get(row.clientUuid)).toBeUndefined()
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.listActiveSummaries).not.toHaveBeenCalled()
    unmount()
  })

  it('本機建立指定週期與額度，遺失分類明細不顯示於列表或摘要', async () => {
    const { state, unmount } = mountBudgets()
    await expect(
      state.createBudget({
        name: '年預算',
        period_type: 'yearly',
        billing_start_day: 15,
        total_limit_amount: '10000',
        is_active: false,
        items: [{ category_id: localIdFromClientUuid('cat-1'), limit_amount: '3000' }],
      }),
    ).resolves.toBe(true)
    const row = (await offlineDb.financeBudgetMirror.toArray())[0]
    if (!row) throw new Error('Expected a persisted budget')
    expect(row).toMatchObject({
      periodType: 'yearly',
      billingStartDay: 15,
      totalLimitAmount: 10000,
      isActive: false,
      items: [{ categoryClientUuid: 'cat-1', limitAmount: 3000 }],
    })
    await offlineDb.financeBudgetMirror.update(row.clientUuid, {
      isActive: true,
      items: [{ categoryClientUuid: 'missing', limitAmount: 100 }],
    })
    await waitUntil(() => state.summaries.value.length === 1)
    expect(state.list.value[0]?.items).toEqual([])
    expect(state.summaries.value[0]?.items).toEqual([])
    unmount()
  })

  it('本機遺失分類或預算不寫入，儲存失敗提供新增與更新 fallback', async () => {
    await offlineDb.financeBudgetMirror.put(budgetMirrorRow())
    const { state, unmount } = mountBudgets()
    await expect(
      state.createBudget({ name: '錯誤分類', items: [{ category_id: -999, limit_amount: '100' }] }),
    ).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('找不到分類 ID -999')
    await expect(state.updateBudget(-999, {})).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('找不到該預算')
    await state.handleDelete(-999)
    expect(mocks.confirmAndDelete).not.toHaveBeenCalled()
    await expect(
      state.updateBudget(localIdFromClientUuid('b-1'), {
        items: [{ category_id: -999, limit_amount: '100' }],
      }),
    ).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('找不到分類 ID -999')
    vi.spyOn(offlineDb.financeBudgetMirror, 'put')
      .mockRejectedValueOnce('disk full')
      .mockRejectedValueOnce('disk full')
    await expect(state.createBudget({ name: '未存入' })).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('預算新增失敗')
    await expect(
      state.updateBudget(localIdFromClientUuid('b-1'), { name: '未存入' }),
    ).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('預算更新失敗')
    expect((await offlineDb.financeBudgetMirror.get('b-1'))?.name).toBe('同步後預算')
    unmount()
  })

  it('本機刪除已同步預算會標記 pending_delete 並從畫面隱藏', async () => {
    await offlineDb.financeBudgetMirror.put(budgetMirrorRow())
    const { state, unmount } = mountBudgets()
    await waitUntil(() => state.list.value.length === 1)
    await state.handleDelete(localIdFromClientUuid('b-1'))
    expect((await offlineDb.financeBudgetMirror.get('b-1'))?.syncStatus).toBe('pending_delete')
    await waitUntil(() => state.list.value.length === 0)
    unmount()
  })

  it('鏡像更新明細遇未同步分類時不呼叫 API', async () => {
    mocks.shouldUseLocalMirror.value = true
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    await offlineDb.financeBudgetMirror.put(budgetMirrorRow())
    await offlineDb.financeCategoryMirror.update('cat-1', { serverId: null })
    const { state, unmount } = mountBudgets()
    await expect(
      state.updateBudget(localIdFromClientUuid('b-1'), {
        items: [{ category_id: localIdFromClientUuid('cat-1'), limit_amount: '100' }],
      }),
    ).resolves.toBe(false)
    expect(mocks.error).toHaveBeenCalledWith('預算的分類尚未完成同步，請稍後再試')
    expect(mocks.update).not.toHaveBeenCalled()
    unmount()
  })

  it('鏡像新增未提供明細仍送出原 payload', async () => {
    mocks.shouldUseLocalMirror.value = true
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    mocks.create.mockResolvedValueOnce({
      result: true,
      data: createFinanceBudget({ client_uuid: 'b-new', items: [] }),
    })
    const { state, unmount } = mountBudgets()
    await expect(state.createBudget({ name: '總額預算' })).resolves.toBe(true)
    expect(mocks.create).toHaveBeenCalledWith({ name: '總額預算', items: undefined })
    expect((await offlineDb.financeBudgetMirror.get('b-new'))?.items).toEqual([])
    unmount()
  })

  it('線上新增、更新與刪除缺少錯誤文案時使用操作 fallback', async () => {
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    mocks.create.mockResolvedValueOnce({ result: true, data: null })
    mocks.update.mockResolvedValueOnce({ result: true, data: null })
    mocks.delete.mockResolvedValueOnce({ result: false })
    const { state, unmount } = mountBudgets()
    await expect(state.createBudget(createBudgetPayload())).resolves.toBe(false)
    await expect(state.updateBudget(5, {})).resolves.toBe(false)
    await state.handleDelete(5)
    expect(mocks.error.mock.calls.map((call: unknown[]) => call[0])).toEqual([
      '預算新增失敗',
      '預算更新失敗',
      '刪除失敗',
    ])
    const error = new Error('network')
    mocks.update.mockRejectedValueOnce(error)
    await expect(state.updateBudget(5, { name: '更新' })).resolves.toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '預算更新失敗')
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })

  it('本機切回線上後補抓清單，後續手動查詢也使用線上來源', async () => {
    const { state, unmount } = mountBudgets(true)
    await waitUntil(() => !state.isLoading.value)
    mocks.fetchData.mockClear()
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    await flushPromises()
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    await state.fetchData()
    expect(mocks.fetchData).toHaveBeenCalledTimes(2)
    expect(state.list.value[0]?.name).toBe(createFinanceBudget().name)
    unmount()
  })
})
