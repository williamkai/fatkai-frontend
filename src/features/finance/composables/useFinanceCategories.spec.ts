import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/core/offline/db'
import { localIdFromClientUuid } from '@/core/offline/localId'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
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

vi.mock('@/core/offline/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: mocks.shouldUseLocalMirror }),
}))
vi.mock('@/core/offline/useIsPwaStandalone', () => ({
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
})
