import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import { createAccount } from '../offline/accountRepository'
import { createTransaction } from '../offline/transactionRepository'
import type { FinanceCategoryMirrorRecord } from '../offline/types'
import type { CategoryItem } from '../types'
import { createFinanceCategory } from '../test/fixtures'
import { useFinanceCategories, type UseFinanceCategoriesReturn } from './useFinanceCategories'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  delete: vi.fn(),
  error: vi.fn(),
  fetchData: vi.fn(),
  listDefaults: vi.fn(),
  sync: vi.fn(),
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

vi.mock('../api', () => ({
  financeCategoryAPI: {
    create: mocks.create,
    delete: mocks.delete,
    list: vi.fn(),
    listDefaults: mocks.listDefaults,
    sync: mocks.sync,
    update: mocks.update,
  },
}))

function categoryMirrorRow(
  overrides: Partial<FinanceCategoryMirrorRecord> = {},
): FinanceCategoryMirrorRecord {
  return {
    clientUuid: 'c-1',
    serverId: 3,
    name: '同步後分類',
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

async function waitUntil(predicate: () => boolean, timeoutMs = 2000): Promise<void> {
  const start = Date.now()
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error('waitUntil: condition never became true')
    await flushPromises()
  }
}

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
  },
}))

interface MountedCategories {
  state: UseFinanceCategoriesReturn
  queryParams: { category_type?: 'income' | 'expense'; page: number; per_page: number }
  unmount: () => void
}

function mountCategories(categories: CategoryItem[] = []): MountedCategories {
  const queryParams = reactive<{
    category_type?: 'income' | 'expense'
    page: number
    per_page: number
  }>({ page: 1, per_page: 100 })
  mocks.useBaseList.mockReturnValue({
    fetchData: mocks.fetchData,
    isLoading: ref(false),
    list: ref(categories),
    queryParams,
  })
  let captured: UseFinanceCategoriesReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFinanceCategories({ fetchListOnMount: true })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Finance Categories composable was not created')
  return { state: captured, queryParams, unmount: () => wrapper.unmount() }
}

describe('useFinanceCategories', () => {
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
    mocks.create.mockResolvedValue({ result: true, data: createFinanceCategory() })
    mocks.delete.mockResolvedValue({ result: true, data: undefined })
    mocks.fetchData.mockResolvedValue(undefined)
    mocks.update.mockResolvedValue({ result: true, data: createFinanceCategory() })
  })

  it('掛載載入並依 income／expense 衍生分類', async () => {
    const categories = [
      createFinanceCategory({ id: 1, category_type: 'expense' }),
      createFinanceCategory({ id: 2, category_type: 'income' }),
    ]
    const { state, unmount } = mountCategories(categories)
    await flushPromises()

    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    expect(state.expenseCategories.value.map((item) => item.id)).toEqual([1])
    expect(state.incomeCategories.value.map((item) => item.id)).toEqual([2])
    unmount()
  })

  it('手動呼叫 fetchCategories 會重新載入列表，且不接受 type 篩選（避免靜默清空既有 queryParams 篩選狀態）', async () => {
    const { state, unmount } = mountCategories()
    await flushPromises()
    mocks.fetchData.mockClear()

    await state.fetchCategories()

    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('新增與更新回傳成功狀態，錯誤保留各自 fallback', async () => {
    const { state, unmount } = mountCategories()
    await flushPromises()
    const createPayload = { name: '薪資', category_type: 'income' as const }

    await expect(state.createCategory(createPayload)).resolves.toBe(true)
    await expect(state.updateCategory(3, { name: '外食' })).resolves.toBe(true)
    expect(mocks.success).toHaveBeenNthCalledWith(1, '分類新增成功')
    expect(mocks.success).toHaveBeenNthCalledWith(2, '分類更新成功')

    const error = new Error('update failed')
    mocks.update.mockRejectedValueOnce(error)
    await expect(state.updateCategory(3, { name: '重試' })).resolves.toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '分類更新失敗')
    unmount()
  })

  it('刪除成功刷新列表；失敗不刷新並回傳 false', async () => {
    const { state, unmount } = mountCategories()
    await flushPromises()
    mocks.fetchData.mockClear()

    await expect(state.deleteCategory(3)).resolves.toBe(true)
    expect(mocks.success).toHaveBeenCalledWith('分類刪除成功')
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)

    const error = new Error('delete failed')
    mocks.delete.mockRejectedValueOnce(error)
    mocks.fetchData.mockClear()
    await expect(state.deleteCategory(3)).resolves.toBe(false)
    expect(mocks.fetchData).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '分類刪除失敗')
    unmount()
  })

  it('新增、更新與刪除的 result=false 均停止後續成功流程', async () => {
    const failed = { result: false, message: '分類規則拒絕', data: null }
    mocks.create.mockResolvedValueOnce(failed)
    mocks.update.mockResolvedValueOnce(failed)
    mocks.delete.mockResolvedValueOnce(failed)
    const { state, unmount } = mountCategories()
    await flushPromises()
    mocks.fetchData.mockClear()

    await expect(state.createCategory({ name: '薪資', category_type: 'income' })).resolves.toBe(
      false,
    )
    await expect(state.updateCategory(3, { name: '外食' })).resolves.toBe(false)
    await expect(state.deleteCategory(3)).resolves.toBe(false)

    expect(mocks.error).toHaveBeenCalledTimes(3)
    expect(mocks.error).toHaveBeenCalledWith('分類規則拒絕')
    expect(mocks.fetchData).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })
})

describe('useFinanceCategories（已同步 + 本地優先讀取偏好開啟，例如 PWA standalone）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mocks.shouldUseLocalMirror.value = true
    mocks.listDefaults.mockResolvedValue({ result: true, data: [] })
    await offlineDb.financeCategoryMirror.clear()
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
    await offlineDb.financeCategoryMirror.put(categoryMirrorRow())
    const { state, unmount } = mountCategories()

    await waitUntil(() => state.allCategories.value.length > 0)

    expect(state.allCategories.value[0]?.name).toBe('同步後分類')
    expect(mocks.fetchData).not.toHaveBeenCalled()
    unmount()
  })

  it('pending_delete 的分類（已同步過但還沒真的推送刪除）不會出現在清單中（M-FINANCE-01 迴歸測試）', async () => {
    await offlineDb.financeCategoryMirror.put(categoryMirrorRow())
    await offlineDb.financeCategoryMirror.put(
      categoryMirrorRow({ clientUuid: 'c-deleted', syncStatus: 'pending_delete' }),
    )
    const { state, unmount } = mountCategories()

    await waitUntil(() => state.allCategories.value.length > 0)

    expect(state.allCategories.value).toHaveLength(1)
    expect(state.allCategories.value[0]?.client_uuid).toBe('c-1')
    unmount()
  })

  it('新增成功後直接把 API 回應寫入本機鏡像，不打額外的重抓/同步 API', async () => {
    mocks.create.mockResolvedValue({
      result: true,
      data: createFinanceCategory({ id: 9, client_uuid: 'server-created-1' }),
    })
    const { state, unmount } = mountCategories()

    await expect(state.createCategory({ name: '薪資', category_type: 'income' })).resolves.toBe(
      true,
    )

    const stored = await offlineDb.financeCategoryMirror.get('server-created-1')
    expect(stored?.syncStatus).toBe('synced')
    expect(stored?.serverId).toBe(9)
    expect(mocks.fetchData).not.toHaveBeenCalled()
    unmount()
  })

  it('新增子分類時，parent_id 帶的是合成 id，打 API 前要換回父分類真正的伺服器 id', async () => {
    await offlineDb.financeCategoryMirror.put(
      categoryMirrorRow({ clientUuid: 'parent-1', serverId: 10, name: '孝親費' }),
    )
    mocks.create.mockResolvedValue({
      result: true,
      data: createFinanceCategory({ id: 20, client_uuid: 'child-created-1', parent_id: 10 }),
    })
    const { state, unmount } = mountCategories()

    // list 給的父分類 id 是本機合成 id（見 mirrorToItem），不是真正的伺服器 id 10。
    const parentLocalId = localIdFromClientUuid('parent-1')
    await expect(
      state.createCategory({
        name: '父親節禮物',
        category_type: 'expense',
        parent_id: parentLocalId,
      }),
    ).resolves.toBe(true)

    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: '父親節禮物', parent_id: 10 }),
    )
    unmount()
  })

  it('新增子分類時，合成 parent_id 對應不到已同步的父分類，回傳 false 且不打 API（避免送出無意義的合成 id）', async () => {
    const { state, unmount } = mountCategories()

    await expect(
      state.createCategory({ name: '父親節禮物', category_type: 'expense', parent_id: 999999 }),
    ).resolves.toBe(false)

    expect(mocks.create).not.toHaveBeenCalled()
    unmount()
  })

  it('更新成功後直接把 API 回應寫入本機鏡像', async () => {
    await offlineDb.financeCategoryMirror.put(categoryMirrorRow({ clientUuid: 'c-9', serverId: 9 }))
    mocks.update.mockResolvedValue({
      result: true,
      data: createFinanceCategory({ id: 9, client_uuid: 'c-9', name: '新名稱' }),
    })
    const { state, unmount } = mountCategories()

    // list 給的是 clientUuid 雜湊出的合成 id（見 mirrorToItem），不是真正的伺服器 id 9，
    // updateCategory 內部要先換回 9 才能打 API。
    const localId = localIdFromClientUuid('c-9')
    await expect(state.updateCategory(localId, { name: '新名稱' })).resolves.toBe(true)

    expect(mocks.update).toHaveBeenCalledWith(9, { name: '新名稱' })
    expect((await offlineDb.financeCategoryMirror.get('c-9'))?.name).toBe('新名稱')
    unmount()
  })

  it('M-025：已同步模式下編輯被後端擋下（blocked）的本機草稿，改寫本機並回到待同步，不打 API', async () => {
    await offlineDb.financeCategoryMirror.put(
      categoryMirrorRow({
        clientUuid: 'blocked-1',
        serverId: null,
        name: '餐飲',
        syncStatus: 'blocked',
      }),
    )
    const { state, unmount } = mountCategories()
    await waitUntil(() => state.allCategories.value.length > 0)

    await expect(
      state.updateCategory(localIdFromClientUuid('blocked-1'), { name: '餐飲（本機）' }),
    ).resolves.toBe(true)

    expect(mocks.update).not.toHaveBeenCalled()
    expect(await offlineDb.financeCategoryMirror.get('blocked-1')).toMatchObject({
      name: '餐飲（本機）',
      syncStatus: 'pending_create',
    })
    unmount()
  })

  it('刪除成功後直接從本機鏡像移除', async () => {
    await offlineDb.financeCategoryMirror.put(categoryMirrorRow({ clientUuid: 'c-9', serverId: 9 }))
    mocks.delete.mockResolvedValue({ result: true, data: true })
    const { state, unmount } = mountCategories()
    await waitUntil(() => state.allCategories.value.length > 0)

    const localId = localIdFromClientUuid('c-9')
    await expect(state.deleteCategory(localId)).resolves.toBe(true)

    expect(mocks.delete).toHaveBeenCalledWith(9)
    expect(await offlineDb.financeCategoryMirror.get('c-9')).toBeUndefined()
    unmount()
  })

  it('更新／刪除時若合成 id 對應不到已同步的本地分類，回傳 false 且不打 API', async () => {
    const { state, unmount } = mountCategories()

    await expect(state.updateCategory(999999, { name: '新名稱' })).resolves.toBe(false)
    await expect(state.deleteCategory(999999)).resolves.toBe(false)

    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.delete).not.toHaveBeenCalled()
    unmount()
  })

  it('localCategories 排序：is_system 優先，其次 sort_order，同權重時 created_at 較早者在前', async () => {
    await offlineDb.financeCategoryMirror.bulkPut([
      categoryMirrorRow({
        clientUuid: 'custom-late',
        serverId: 1,
        name: '自訂-後建立',
        sortOrder: 1,
        createdAt: '2026-02-01T00:00:00Z',
      }),
      categoryMirrorRow({
        clientUuid: 'custom-early',
        serverId: 2,
        name: '自訂-先建立',
        sortOrder: 1,
        createdAt: '2026-01-01T00:00:00Z',
      }),
      categoryMirrorRow({
        clientUuid: 'system-1',
        serverId: 3,
        name: '系統分類',
        isSystem: true,
        sortOrder: 5,
      }),
      categoryMirrorRow({ clientUuid: 'custom-0', serverId: 4, name: '自訂-權重0', sortOrder: 0 }),
    ])
    const { state, unmount } = mountCategories()

    await waitUntil(() => state.allCategories.value.length === 4)

    expect(state.allCategories.value.map((c) => c.name)).toEqual([
      '系統分類',
      '自訂-權重0',
      '自訂-先建立',
      '自訂-後建立',
    ])
    unmount()
  })

  it('mirrorToItem 解析 parent_id／parent：子分類先同步到本機時 parent 先是 null，父分類同步下來後自動解析成功', async () => {
    await offlineDb.financeCategoryMirror.put(
      categoryMirrorRow({
        clientUuid: 'child-1',
        serverId: 20,
        name: '外食',
        parentServerId: 10,
      }),
    )
    const { state, unmount } = mountCategories()
    await waitUntil(() => state.allCategories.value.length > 0)

    // 父分類尚未同步到本機：先自我保護回傳 null，而不是誤指到不存在的分類
    expect(state.allCategories.value[0]?.parent_id).toBeNull()
    expect(state.allCategories.value[0]?.parent).toBeNull()

    await offlineDb.financeCategoryMirror.put(
      categoryMirrorRow({ clientUuid: 'parent-1', serverId: 10, name: '飲食' }),
    )
    await waitUntil(() => state.allCategories.value.length === 2)

    const child = state.allCategories.value.find((c) => c.client_uuid === 'child-1')
    expect(child?.parent_id).toBe(localIdFromClientUuid('parent-1'))
    expect(child?.parent).toMatchObject({ name: '飲食' })
    unmount()
  })
})

describe('useFinanceCategories（Local-Only 模式，本機建立分類）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mocks.shouldUseLocalMirror.value = false
    mocks.listDefaults.mockResolvedValue({ result: true, data: [] })
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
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
    // 使用者主動關閉同步 → local_only_by_choice，isLocalOnly 為 true
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, false)
  })

  it('createCategory 帶父分類時，反查本機記錄的 clientUuid 存成 parentClientUuid（父分類尚未推送過）', async () => {
    await offlineDb.financeCategoryMirror.put(
      categoryMirrorRow({ clientUuid: 'parent-1', serverId: null, name: '飲食' }),
    )
    const { state, unmount } = mountCategories()
    await waitUntil(() => state.allCategories.value.length > 0)
    const parentId = localIdFromClientUuid('parent-1')

    await expect(
      state.createCategory({
        name: '外食',
        category_type: 'expense',
        parent_id: parentId,
        sort_order: 2,
      }),
    ).resolves.toBe(true)

    const stored = (await offlineDb.financeCategoryMirror.toArray()).find((c) => c.name === '外食')
    expect(stored).toMatchObject({
      parentClientUuid: 'parent-1',
      parentServerId: null,
      sortOrder: 2,
      syncStatus: 'pending_create',
    })
    unmount()
  })

  it('createCategory 沒有父分類時，parentClientUuid／parentServerId 皆為 null', async () => {
    const { state, unmount } = mountCategories()
    await flushPromises()

    await expect(state.createCategory({ name: '娛樂', category_type: 'expense' })).resolves.toBe(
      true,
    )

    const stored = (await offlineDb.financeCategoryMirror.toArray()).find((c) => c.name === '娛樂')
    expect(stored).toMatchObject({ parentClientUuid: null, parentServerId: null, sortOrder: 0 })
    unmount()
  })

  it('updateCategory 更新本機分類名稱／顏色並可清除顏色', async () => {
    const { state, unmount } = mountCategories()
    await expect(
      state.createCategory({ name: '交通', category_type: 'expense', color: '#123456' }),
    ).resolves.toBe(true)
    const created = (await offlineDb.financeCategoryMirror.toArray()).find(
      (c) => c.name === '交通',
    )!
    const localId = localIdFromClientUuid(created.clientUuid)

    await expect(
      state.updateCategory(localId, { name: '大眾運輸', color: '#123456' }),
    ).resolves.toBe(true)

    expect(mocks.success).toHaveBeenCalledWith('分類更新成功（本機儲存，未同步）')
    let stored = await offlineDb.financeCategoryMirror.get(created.clientUuid)
    expect(stored).toMatchObject({ name: '大眾運輸', color: '#123456' })

    await expect(state.updateCategory(localId, { color: null })).resolves.toBe(true)

    stored = await offlineDb.financeCategoryMirror.get(created.clientUuid)
    expect(stored?.color).toBeNull()
    unmount()
  })

  it('M-025：Local-Only 建立同層同名分類會被擋下並提示；不同層或不同收支類型可同名', async () => {
    await offlineDb.financeCategoryMirror.put(
      categoryMirrorRow({
        clientUuid: 'p-1',
        serverId: null,
        name: '飲食',
        categoryType: 'expense',
      }),
    )
    const { state, unmount } = mountCategories()
    await waitUntil(() => state.allCategories.value.length > 0)
    await expect(state.createCategory({ name: '娛樂', category_type: 'expense' })).resolves.toBe(
      true,
    )

    await expect(state.createCategory({ name: ' 娛樂 ', category_type: 'expense' })).resolves.toBe(
      false,
    )
    expect(mocks.error).toHaveBeenCalledWith('同一層已有名為「娛樂」的分類')
    await expect(state.createCategory({ name: '娛樂', category_type: 'income' })).resolves.toBe(
      true,
    )
    await expect(
      state.createCategory({
        name: '娛樂',
        category_type: 'expense',
        parent_id: localIdFromClientUuid('p-1'),
      }),
    ).resolves.toBe(true)

    const names = (await offlineDb.financeCategoryMirror.toArray()).filter((c) => c.name === '娛樂')
    expect(names).toHaveLength(3)
    unmount()
  })

  it('M-025：個人分類可以與系統分類（含離線備援內建清單）同名，不算同層重名', async () => {
    await offlineDb.financeCategoryMirror.put(
      categoryMirrorRow({
        clientUuid: 'fallback-seed',
        serverId: null,
        name: '交通',
        categoryType: 'expense',
        syncStatus: 'synced',
      }),
    )
    const { state, unmount } = mountCategories()
    await waitUntil(() => state.allCategories.value.length > 0)

    await expect(state.createCategory({ name: '交通', category_type: 'expense' })).resolves.toBe(
      true,
    )

    expect(mocks.error).not.toHaveBeenCalled()
    unmount()
  })

  it('M-025：Local-Only 改名成同層已存在的名稱會被擋下，原分類不變', async () => {
    const { state, unmount } = mountCategories()
    await state.createCategory({ name: '交通', category_type: 'expense' })
    await state.createCategory({ name: '餐飲', category_type: 'expense' })
    const traffic = (await offlineDb.financeCategoryMirror.toArray()).find(
      (c) => c.name === '交通',
    )!

    await expect(
      state.updateCategory(localIdFromClientUuid(traffic.clientUuid), { name: '餐飲' }),
    ).resolves.toBe(false)

    expect(mocks.error).toHaveBeenCalledWith('同一層已有名為「餐飲」的分類')
    expect((await offlineDb.financeCategoryMirror.get(traffic.clientUuid))?.name).toBe('交通')
    unmount()
  })

  it('updateCategory 找不到合成 id 對應的本機分類時，回傳 false 且不寫入', async () => {
    const { state, unmount } = mountCategories()

    await expect(state.updateCategory(999999, { name: '新名稱' })).resolves.toBe(false)

    expect(mocks.error).toHaveBeenCalledWith('找不到該分類')
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })

  it('deleteCategory 刪除從未推送過的本機分類：直接整列刪除', async () => {
    const { state, unmount } = mountCategories()
    await expect(state.createCategory({ name: '待刪除', category_type: 'expense' })).resolves.toBe(
      true,
    )
    const created = (await offlineDb.financeCategoryMirror.toArray()).find(
      (c) => c.name === '待刪除',
    )!
    const localId = localIdFromClientUuid(created.clientUuid)

    await expect(state.deleteCategory(localId)).resolves.toBe(true)

    expect(mocks.success).toHaveBeenCalledWith('分類刪除成功（本機儲存，未同步）')
    expect(await offlineDb.financeCategoryMirror.get(created.clientUuid)).toBeUndefined()
    unmount()
  })

  it('deleteCategory 分類仍被未刪除的交易引用時，回傳 false 且不刪除（比照後端 has_delete_references）', async () => {
    const { state, unmount } = mountCategories()
    await expect(state.createCategory({ name: '餐飲', category_type: 'expense' })).resolves.toBe(
      true,
    )
    const created = (await offlineDb.financeCategoryMirror.toArray()).find(
      (c) => c.name === '餐飲',
    )!
    const localId = localIdFromClientUuid(created.clientUuid)
    const account = await createAccount({
      name: '測試帳戶',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 1000,
      note: null,
      creditCardSettings: null,
    })
    await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: created.clientUuid,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-01-01T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    mocks.success.mockClear()

    await expect(state.deleteCategory(localId)).resolves.toBe(false)

    expect(mocks.error).toHaveBeenCalledWith('此分類仍被使用（交易或預算），無法刪除')
    expect(mocks.success).not.toHaveBeenCalled()
    expect(await offlineDb.financeCategoryMirror.get(created.clientUuid)).toBeDefined()
    unmount()
  })

  it('deleteCategory 找不到合成 id 對應的本機分類時，回傳 false', async () => {
    const { state, unmount } = mountCategories()

    await expect(state.deleteCategory(999999)).resolves.toBe(false)

    expect(mocks.error).toHaveBeenCalledWith('找不到該分類')
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })
})
