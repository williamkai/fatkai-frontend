import { flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, reactive, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import type { CatalogOnlineFirstResult } from '@/offline/mirror/createCatalogOfflineStack'
import {
  useCatalogLibraryPage,
  type CatalogLibraryMessages,
  type CatalogLibraryQuery,
  type UseCatalogLibraryPageReturn,
} from './useCatalogLibraryPage'

interface TestItem {
  id: number
  client_uuid: string
  name: string
  score: number
  updated_at?: string | null
  parent_id: number | null
}

interface TestRecord {
  clientUuid: string
  serverId: number | null
  name: string
  score: number
  isPublic: boolean
  creatorId: number | null
  parentId: number | null
  updatedAt?: string | null
}

interface TestInput {
  name: string
  score: number
}

interface TestCreate {
  name: string
  score: number
}

interface TestQuery extends CatalogLibraryQuery {
  sort_by?: 'updated_at' | 'score'
}

const MESSAGES: CatalogLibraryMessages = {
  itemLabel: '項目',
  updated: 'updated-msg',
  cannotDeleteLocally: 'cannot-delete-msg',
  syncedDuringConfirm: 'synced-during-confirm-msg',
  deletedLocally: 'deleted-locally-msg',
}

const mocks = vi.hoisted(() => ({
  shouldUseLocalMirror: { value: false },
  mode: { value: 'local_only_by_choice' as string },
  authUser: { id: undefined as number | undefined },
  hasModule: vi.fn(),
  confirmAndDelete: vi.fn(),
  messageSuccess: vi.fn(),
  messageInfo: vi.fn(),
  messageError: vi.fn(),
}))

vi.mock('@/offline/mode/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({
    shouldReadLocalMirror: mocks.shouldUseLocalMirror,
    mode: mocks.mode,
  }),
}))

vi.mock('@/stores/serverAvailability', () => ({
  useServerAvailabilityStore: () => ({ isServerAvailable: true, markServerUnavailable: vi.fn() }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: mocks.authUser, hasModule: mocks.hasModule }),
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: mocks.messageSuccess,
    info: mocks.messageInfo,
    error: mocks.messageError,
    warning: vi.fn(),
  },
}))

function createRecord(overrides: Partial<TestRecord> = {}): TestRecord {
  return {
    clientUuid: 'uuid-1',
    serverId: 10,
    name: '項目',
    score: 1,
    isPublic: false,
    creatorId: null,
    parentId: null,
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

/** 測試用合成 id：serverId 無關，一律用 clientUuid 尾碼產生負數，模擬 localIdFromClientUuid */
function localIdOf(clientUuid: string): number {
  return -Number(clientUuid.replace(/\D/g, '') || '0') - 1
}

function mirrorToItem(record: TestRecord): TestItem {
  return {
    id: localIdOf(record.clientUuid),
    client_uuid: record.clientUuid,
    name: record.name,
    score: record.score,
    updated_at: record.updatedAt,
    parent_id: null,
  }
}

function createOnline() {
  return {
    list: ref<TestItem[]>([]),
    totalItems: ref(0),
    queryParams: reactive<TestQuery>({ keyword: '', page: 1, per_page: 12, scope: 'smart' }),
    fetch: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    handleSearch: vi.fn<() => void>(),
    changePage: vi.fn<(page: number) => void>(),
    handleDelete: vi.fn<(id: number) => Promise<boolean | void>>().mockResolvedValue(true),
    isLoading: ref(false),
    loadError: ref(false),
    showFormDialog: ref(false),
    editingItem: ref<TestItem | null>(null) as Ref<TestItem | null>,
    isFormSubmitting: ref(false),
    openCreate: vi.fn<() => void>(),
    openEdit: vi.fn<(item: TestItem) => void>(),
    submitForm: vi.fn<(data: TestCreate) => Promise<TestItem | null>>().mockResolvedValue(null),
  }
}

function createSync(records: TestRecord[]) {
  return {
    isOnline: ref(true),
    isPwaStandalone: ref(true),
    isSyncing: ref(false),
    searchOffline: vi.fn<(keyword: string) => Promise<TestRecord[]>>(async (keyword) =>
      records.filter((record) => record.name.includes(keyword)),
    ),
    listOffline: vi.fn<() => Promise<TestRecord[]>>(async () => records),
    listOfflineByServerIds: vi.fn(),
    createOffline: vi.fn<(input: TestInput) => Promise<TestRecord>>(async () => createRecord()),
    createOnlineFirst: vi.fn<(input: TestInput) => Promise<CatalogOnlineFirstResult<TestRecord>>>(
      async () => ({ status: 'synced', record: createRecord() }),
    ),
    updateOffline: vi
      .fn<(clientUuid: string, fields: Partial<TestInput>) => Promise<void>>()
      .mockResolvedValue(undefined),
    syncNow: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
  }
}

interface Mounted {
  state: UseCatalogLibraryPageReturn<TestItem, TestQuery, TestCreate>
  online: ReturnType<typeof createOnline>
  sync: ReturnType<typeof createSync>
  deps: {
    getByClientUuid: ReturnType<
      typeof vi.fn<(clientUuid: string) => Promise<TestRecord | undefined>>
    >
    removeByClientUuid: ReturnType<typeof vi.fn<(clientUuid: string) => Promise<void>>>
    updateImageUrl: ReturnType<typeof vi.fn<(clientUuid: string, url: string) => Promise<void>>>
    isReferencedLocally: ReturnType<typeof vi.fn<(clientUuid: string) => Promise<boolean>>>
    uploadImage: ReturnType<typeof vi.fn<(id: number, file: File) => Promise<string | null>>>
  }
}

function mountPage(
  records: TestRecord[] = [],
  extra: { autoFetch?: boolean; listUsedServerIds?: () => Promise<Set<number>> } = {},
): Mounted {
  const online = createOnline()
  const sync = createSync(records)
  const deps: Mounted['deps'] = {
    getByClientUuid: vi.fn(async (clientUuid: string) =>
      records.find((record) => record.clientUuid === clientUuid),
    ),
    removeByClientUuid: vi.fn(async () => undefined),
    updateImageUrl: vi.fn(async () => undefined),
    isReferencedLocally: vi.fn(async () => false),
    uploadImage: vi.fn(async () => 'https://cdn.example/new.png'),
  }

  let captured: Mounted['state'] | null = null
  mount(
    defineComponent({
      setup() {
        captured = useCatalogLibraryPage<TestItem, TestRecord, TestInput, TestQuery, TestCreate>({
          moduleCode: SystemModuleCode.FOOD_LIB,
          autoFetch: extra.autoFetch,
          listUsedServerIds: extra.listUsedServerIds,
          online,
          sync,
          getByClientUuid: deps.getByClientUuid,
          removeByClientUuid: deps.removeByClientUuid,
          updateImageUrl: deps.updateImageUrl,
          mirrorToItem,
          toOfflineFields: (data) => ({ name: data.name.trim(), score: data.score }),
          isReferencedLocally: deps.isReferencedLocally,
          keywordRelevance: true,
          localComparator: (sortBy) => (sortBy === 'score' ? (a, b) => a.score - b.score : null),
          createImageUpload: () => ({
            isUploading: ref(false),
            isOnline: ref(true),
            uploadImage: deps.uploadImage,
          }),
          messages: MESSAGES,
        })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useCatalogLibraryPage did not initialize')
  return { state: captured, online, sync, deps }
}

const names = (state: Mounted['state']): string[] => state.list.value.map((item) => item.name)

function firstItem(state: Mounted['state']): TestItem {
  const item = state.list.value[0]
  if (!item) throw new Error('list is empty')
  return item
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.shouldUseLocalMirror.value = false
  mocks.mode.value = 'local_only_by_choice'
  mocks.authUser.id = undefined
  mocks.hasModule.mockReturnValue(true)
  mocks.confirmAndDelete.mockImplementation(async (run: () => Promise<boolean | void>) => {
    const outcome = await run()
    return outcome !== false
  })
})

describe('useCatalogLibraryPage：線上模式', () => {
  it('掛載時只呼叫線上 fetch，清單／查詢參數／分頁都轉發到線上 composable', async () => {
    const page = mountPage([createRecord()])
    await flushPromises()

    expect(page.online.fetch).toHaveBeenCalledTimes(1)
    expect(page.sync.listOffline).not.toHaveBeenCalled()

    page.online.list.value = [mirrorToItem(createRecord({ name: '線上項目' }))]
    page.online.totalItems.value = 30
    expect(names(page.state)).toEqual(['線上項目'])
    expect(page.state.totalItems.value).toBe(30)

    page.state.queryParams.keyword = '雞'
    expect(page.online.queryParams.keyword).toBe('雞')

    page.state.handleSearch()
    page.state.changePage(3)
    expect(page.online.handleSearch).toHaveBeenCalledTimes(1)
    expect(page.online.changePage).toHaveBeenCalledWith(3)
  })

  it('刪除、編輯、送出與上傳都直接用畫面上的 id 走線上路徑，不碰本機鏡像', async () => {
    const page = mountPage()
    const item = mirrorToItem(createRecord())

    await page.state.handleDelete(5)
    page.state.openEdit(item)
    await page.state.submitForm({ name: '新項目', score: 3 })
    await page.state.handleUploadImage(5, new File(['x'], 'a.png'))

    expect(page.online.handleDelete).toHaveBeenCalledWith(5)
    expect(page.online.openEdit).toHaveBeenCalledWith(item)
    expect(page.online.submitForm).toHaveBeenCalledWith({ name: '新項目', score: 3 })
    expect(page.deps.uploadImage).toHaveBeenCalledWith(5, expect.any(File))
    expect(page.deps.removeByClientUuid).not.toHaveBeenCalled()
    expect(page.deps.updateImageUrl).not.toHaveBeenCalled()
    expect(page.sync.createOffline).not.toHaveBeenCalled()
  })

  it('localDeleteVisibility 回傳 undefined 交給元件線上判斷；有模組權限即可上傳', () => {
    const page = mountPage()

    expect(page.state.localDeleteVisibility('uuid-1')).toBeUndefined()
    expect(page.state.canUploadImage('uuid-1')).toBe(true)

    mocks.hasModule.mockImplementation((code: SystemModuleCode) => code !== SystemModuleCode.FILES)
    const noFiles = mountPage()
    expect(noFiles.state.canUploadImage('uuid-1')).toBe(false)
  })
})

describe('useCatalogLibraryPage：本機優先模式的清單', () => {
  beforeEach(() => {
    mocks.shouldUseLocalMirror.value = true
  })

  it('listUsedServerIds 只在 unused_public 範圍才讀取，已被本機紀錄引用的不算未用過', async () => {
    const listUsed = vi.fn(async () => new Set<number>([10]))
    const page = mountPage(
      [createRecord({ clientUuid: 'uuid-1', name: '雞胸肉', isPublic: true, creatorId: 1 })],
      { listUsedServerIds: listUsed },
    )
    await flushPromises()
    expect(listUsed).not.toHaveBeenCalled()
    expect(names(page.state)).toEqual(['雞胸肉'])

    page.state.queryParams.scope = 'unused_public'
    page.state.handleSearch()
    await flushPromises()
    expect(listUsed).toHaveBeenCalledTimes(1)
    expect(names(page.state)).toEqual([])
  })

  it('autoFetch 為 false 時掛載不讀取；clearList 清空本機載入結果', async () => {
    const page = mountPage([createRecord({ clientUuid: 'uuid-1', name: '雞胸肉' })], {
      autoFetch: false,
    })
    await flushPromises()
    expect(page.sync.listOffline).not.toHaveBeenCalled()
    expect(names(page.state)).toEqual([])

    await page.state.fetch()
    expect(names(page.state)).toEqual(['雞胸肉'])

    page.state.clearList()
    expect(names(page.state)).toEqual([])
    expect(page.online.list.value).toEqual([])
  })

  it('掛載時讀本機目錄，不打線上 API；關鍵字搜尋改用 searchOffline 並回到第 1 頁', async () => {
    const page = mountPage([
      createRecord({ clientUuid: 'uuid-1', name: '雞胸肉' }),
      createRecord({ clientUuid: 'uuid-2', name: '牛肉' }),
    ])
    await flushPromises()

    expect(page.sync.listOffline).toHaveBeenCalledTimes(1)
    expect(page.online.fetch).not.toHaveBeenCalled()
    expect(page.state.totalItems.value).toBe(2)

    page.state.queryParams.page = 2
    page.state.queryParams.keyword = '雞'
    page.state.handleSearch()
    await flushPromises()

    expect(page.sync.searchOffline).toHaveBeenCalledWith('雞')
    expect(page.state.queryParams.page).toBe(1)
    expect(names(page.state)).toEqual(['雞胸肉'])
    expect(page.online.handleSearch).not.toHaveBeenCalled()
  })

  it('L-089：搜尋回應反序完成時，舊查詢不覆蓋最新結果，loading 直到最新查詢完成才解除', async () => {
    const page = mountPage([
      createRecord({ clientUuid: 'uuid-1', name: '雞胸肉' }),
      createRecord({ clientUuid: 'uuid-2', name: '牛肉' }),
    ])
    await flushPromises()

    const resolvers: Array<(records: TestRecord[]) => void> = []
    page.sync.searchOffline.mockImplementation(
      () => new Promise<TestRecord[]>((resolve) => resolvers.push(resolve)),
    )
    page.state.queryParams.keyword = '雞'
    page.state.handleSearch()
    page.state.queryParams.keyword = '牛'
    page.state.handleSearch()
    const [resolveOld, resolveNew] = resolvers
    if (!resolveOld || !resolveNew) throw new Error('searches not started')

    resolveOld([createRecord({ clientUuid: 'uuid-1', name: '雞胸肉' })])
    await flushPromises()
    expect(page.state.isLoading.value).toBe(true)
    // 舊查詢的結果被丟棄：清單維持原狀，沒有被縮成只剩「雞胸肉」
    expect(names(page.state)).toEqual(['雞胸肉', '牛肉'])

    resolveNew([createRecord({ clientUuid: 'uuid-2', name: '牛肉' })])
    await flushPromises()
    expect(names(page.state)).toEqual(['牛肉'])
    expect(page.state.isLoading.value).toBe(false)
  })

  it('L-095：本機讀取失敗時保留舊清單、只提示一次錯誤、loading 恢復且不外拋', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const page = mountPage([createRecord({ clientUuid: 'uuid-1', name: '雞胸肉' })])
    await flushPromises()

    page.sync.listOffline.mockRejectedValueOnce(new DOMException('boom', 'UnknownError'))
    await expect(page.state.fetch()).resolves.toBeUndefined()

    expect(names(page.state)).toEqual(['雞胸肉'])
    expect(page.state.isLoading.value).toBe(false)
    expect(mocks.messageError).toHaveBeenCalledTimes(1)
    warnSpy.mockRestore()
  })

  it('依 scope 篩選：smart 排除自己已 fork 過的公開來源', async () => {
    const page = mountPage([
      createRecord({
        clientUuid: 'uuid-1',
        serverId: 1,
        name: '公開原版',
        isPublic: true,
        creatorId: 99,
      }),
      createRecord({ clientUuid: 'uuid-2', serverId: 2, name: '我的 fork', parentId: 1 }),
      createRecord({
        clientUuid: 'uuid-3',
        serverId: 3,
        name: '其他公開',
        isPublic: true,
        creatorId: 99,
      }),
    ])
    await flushPromises()

    expect(names(page.state).sort()).toEqual(['其他公開', '我的 fork'])

    page.state.queryParams.scope = 'mine'
    expect(names(page.state)).toEqual(['我的 fork'])
  })

  it('feature 提供的比較函式依 order 決定方向；未支援的欄位退回 updated_at，缺值當最舊', async () => {
    const page = mountPage([
      createRecord({
        clientUuid: 'uuid-1',
        name: 'A',
        score: 5,
        updatedAt: '2026-01-02T00:00:00Z',
      }),
      createRecord({ clientUuid: 'uuid-2', name: 'B', score: 1, updatedAt: null }),
      createRecord({
        clientUuid: 'uuid-3',
        name: 'C',
        score: 3,
        updatedAt: '2026-01-03T00:00:00Z',
      }),
    ])
    await flushPromises()

    // 預設沒有 sort_by／order：updated_at 由新到舊，缺值排最後
    expect(names(page.state)).toEqual(['C', 'A', 'B'])

    page.state.queryParams.sort_by = 'score'
    page.state.queryParams.order = 'asc'
    expect(names(page.state)).toEqual(['B', 'C', 'A'])

    page.state.queryParams.order = 'desc'
    expect(names(page.state)).toEqual(['A', 'C', 'B'])

    page.state.queryParams.sort_by = 'updated_at'
    page.state.queryParams.order = 'asc'
    expect(names(page.state)).toEqual(['B', 'A', 'C'])
  })

  it('本機排序對齊後端：我的優先 → 關鍵字相關度 → updated_at → id；mine_first=false 則不置頂', async () => {
    mocks.authUser.id = 5
    const page = mountPage([
      createRecord({
        clientUuid: 'uuid-1',
        serverId: 1,
        name: '我的炸雞',
        isPublic: false,
        creatorId: 5,
      }),
      createRecord({ clientUuid: 'uuid-2', serverId: 2, name: '雞', isPublic: true, creatorId: 1 }),
      createRecord({
        clientUuid: 'uuid-3',
        serverId: 3,
        name: '炸雞',
        isPublic: true,
        creatorId: 1,
      }),
    ])
    await flushPromises()

    expect(names(page.state)).toEqual(['我的炸雞', '炸雞', '雞'])

    page.state.queryParams.mine_first = false
    expect(names(page.state)).toEqual(['炸雞', '雞', '我的炸雞'])

    page.state.queryParams.mine_first = true
    page.state.queryParams.keyword = '雞'
    page.state.handleSearch()
    await flushPromises()
    expect(names(page.state)).toEqual(['我的炸雞', '雞', '炸雞'])

    page.state.queryParams.scope = 'public'
    await flushPromises()
    expect(names(page.state)).toEqual(['雞', '炸雞'])
  })

  it('本機分頁依 per_page 切片，changePage 不打線上 API', async () => {
    const records = Array.from({ length: 5 }, (_, index) =>
      createRecord({ clientUuid: `uuid-${index + 1}`, name: `項目${index + 1}`, score: index }),
    )
    const page = mountPage(records)
    await flushPromises()
    page.state.queryParams.per_page = 2
    page.state.queryParams.sort_by = 'score'
    page.state.queryParams.order = 'asc'

    page.state.changePage(3)

    expect(page.state.totalItems.value).toBe(5)
    expect(names(page.state)).toEqual(['項目5'])
    expect(page.online.changePage).not.toHaveBeenCalled()
  })
})

describe('useCatalogLibraryPage：本機優先模式的刪除', () => {
  beforeEach(() => {
    mocks.shouldUseLocalMirror.value = true
  })

  it('從未推送且未被引用的草稿：確認後刪本機列並顯示 feature 提示', async () => {
    const draft = createRecord({ clientUuid: 'uuid-1', serverId: null, name: '草稿' })
    const page = mountPage([draft])
    await flushPromises()

    expect(page.state.localDeleteVisibility('uuid-1')).toBe(true)
    const ok = await page.state.handleDelete(localIdOf('uuid-1'))

    expect(ok).toBe(true)
    expect(page.deps.removeByClientUuid).toHaveBeenCalledWith('uuid-1')
    expect(mocks.confirmAndDelete).toHaveBeenCalledWith(expect.any(Function), {
      message: '確定要刪除「草稿」嗎？',
      successMessage: MESSAGES.deletedLocally,
    })
    expect(page.online.handleDelete).not.toHaveBeenCalled()
  })

  it('被本機紀錄引用中的草稿不可刪，顯示 cannotDeleteLocally', async () => {
    const page = mountPage([createRecord({ clientUuid: 'uuid-1', serverId: null })])
    page.deps.isReferencedLocally.mockResolvedValue(true)
    await flushPromises()

    expect(page.state.localDeleteVisibility('uuid-1')).toBe(false)
    const ok = await page.state.handleDelete(localIdOf('uuid-1'))

    expect(ok).toBe(false)
    expect(mocks.messageInfo).toHaveBeenCalledWith(MESSAGES.cannotDeleteLocally)
    expect(mocks.confirmAndDelete).not.toHaveBeenCalled()
  })

  it('確認期間被同步走（重查已有 serverId）就不刪，顯示 syncedDuringConfirm', async () => {
    const page = mountPage([createRecord({ clientUuid: 'uuid-1', serverId: null })])
    await flushPromises()
    page.deps.getByClientUuid.mockResolvedValue(
      createRecord({ clientUuid: 'uuid-1', serverId: 44 }),
    )

    const ok = await page.state.handleDelete(localIdOf('uuid-1'))

    expect(ok).toBe(false)
    expect(mocks.messageInfo).toHaveBeenCalledWith(MESSAGES.syncedDuringConfirm)
    expect(page.deps.removeByClientUuid).not.toHaveBeenCalled()
  })

  it('M-004：確認期間有紀錄開始引用它，刪除前重新檢查引用就不刪，顯示 cannotDeleteLocally', async () => {
    const page = mountPage([createRecord({ clientUuid: 'uuid-1', serverId: null })])
    await flushPromises()
    expect(page.state.localDeleteVisibility('uuid-1')).toBe(true)
    page.deps.isReferencedLocally.mockResolvedValue(true)

    const ok = await page.state.handleDelete(localIdOf('uuid-1'))

    expect(ok).toBe(false)
    expect(mocks.messageInfo).toHaveBeenCalledWith(MESSAGES.cannotDeleteLocally)
    expect(page.deps.removeByClientUuid).not.toHaveBeenCalled()
  })

  it('已同步項目改用真正 serverId 走線上刪除，成功才一併刪本機列', async () => {
    const page = mountPage([createRecord({ clientUuid: 'uuid-1', serverId: 44 })])
    await flushPromises()

    expect(page.state.localDeleteVisibility('uuid-1')).toBeUndefined()
    await page.state.handleDelete(localIdOf('uuid-1'))
    expect(page.online.handleDelete).toHaveBeenCalledWith(44)
    expect(page.deps.removeByClientUuid).toHaveBeenCalledWith('uuid-1')

    page.deps.removeByClientUuid.mockClear()
    page.online.handleDelete.mockResolvedValue(false)
    await page.state.handleDelete(localIdOf('uuid-1'))
    expect(page.deps.removeByClientUuid).not.toHaveBeenCalled()
  })
})

describe('useCatalogLibraryPage：本機優先模式的新增／編輯', () => {
  beforeEach(() => {
    mocks.shouldUseLocalMirror.value = true
  })

  it('模組未同步時新增走 createOffline（經 feature 欄位映射），關閉對話框並顯示本機儲存提示', async () => {
    const page = mountPage()
    await flushPromises()
    page.online.showFormDialog.value = true

    await page.state.submitForm({ name: '  新項目  ', score: 7 })

    expect(page.sync.createOffline).toHaveBeenCalledWith({ name: '新項目', score: 7 })
    expect(page.online.showFormDialog.value).toBe(false)
    expect(mocks.messageSuccess).toHaveBeenCalledWith('項目已新增（本機儲存，未同步）')
    expect(page.online.submitForm).not.toHaveBeenCalled()
    expect(page.state.isFormSubmitting.value).toBe(false)
  })

  it('編輯本機草稿（合成負數 id）走 updateOffline 並顯示 updated', async () => {
    const page = mountPage([createRecord({ clientUuid: 'uuid-1', serverId: null })])
    await flushPromises()
    const item = firstItem(page.state)
    page.online.openEdit.mockImplementation((target: TestItem) => {
      page.online.editingItem.value = target
    })

    page.state.openEdit(item)
    await page.state.submitForm({ name: '改名', score: 2 })

    expect(page.online.openEdit).toHaveBeenCalledWith(item)
    expect(page.sync.updateOffline).toHaveBeenCalledWith('uuid-1', { name: '改名', score: 2 })
    expect(page.online.editingItem.value).toBeNull()
    expect(mocks.messageSuccess).toHaveBeenCalledWith(MESSAGES.updated)
    expect(page.online.submitForm).not.toHaveBeenCalled()
  })

  it('編輯已同步項目：換成 serverId 走線上，成功（對話框關閉）後 patch 本機鏡像', async () => {
    const page = mountPage([createRecord({ clientUuid: 'uuid-1', serverId: 44 })])
    await flushPromises()
    page.online.openEdit.mockImplementation((target: TestItem) => {
      page.online.editingItem.value = target
      page.online.showFormDialog.value = true
    })
    page.online.submitForm.mockImplementation(async () => {
      page.online.showFormDialog.value = false
      page.online.editingItem.value = null
      return null
    })

    page.state.openEdit(firstItem(page.state))
    await page.state.submitForm({ name: '線上改名', score: 9 })

    expect(page.online.openEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 44 }))
    expect(page.online.submitForm).toHaveBeenCalledWith({ name: '線上改名', score: 9 })
    expect(page.sync.updateOffline).toHaveBeenCalledWith('uuid-1', { name: '線上改名', score: 9 })
  })

  it('線上編輯失敗（對話框仍開著）時不 patch 本機鏡像', async () => {
    const page = mountPage([createRecord({ clientUuid: 'uuid-1', serverId: 44 })])
    await flushPromises()
    page.online.openEdit.mockImplementation((target: TestItem) => {
      page.online.editingItem.value = target
      page.online.showFormDialog.value = true
    })

    page.state.openEdit(firstItem(page.state))
    await page.state.submitForm({ name: '失敗', score: 0 })

    expect(page.online.submitForm).toHaveBeenCalled()
    expect(page.sync.updateOffline).not.toHaveBeenCalled()
  })
})

describe('useCatalogLibraryPage：本機優先模式的圖片上傳', () => {
  beforeEach(() => {
    mocks.shouldUseLocalMirror.value = true
  })

  it('本機草稿不能上傳；已同步項目用 serverId 上傳並把 url patch 回本機鏡像', async () => {
    const page = mountPage([
      createRecord({ clientUuid: 'uuid-1', serverId: 44 }),
      createRecord({ clientUuid: 'uuid-2', serverId: null }),
    ])
    await flushPromises()

    expect(page.state.canUploadImage('uuid-1')).toBe(true)
    expect(page.state.canUploadImage('uuid-2')).toBe(false)

    const uploading = computed(() => page.state.uploadingItemId.value)
    const pending = page.state.handleUploadImage(localIdOf('uuid-1'), new File(['x'], 'a.png'))
    expect(uploading.value).toBe(localIdOf('uuid-1'))
    await pending

    expect(page.deps.uploadImage).toHaveBeenCalledWith(44, expect.any(File))
    expect(page.deps.updateImageUrl).toHaveBeenCalledWith('uuid-1', 'https://cdn.example/new.png')
    expect(uploading.value).toBeNull()
  })

  it('L-092：第一筆的本機鏡像收尾完成時，第二筆仍在上傳，uploadingItemId 不被清掉', async () => {
    const page = mountPage([
      createRecord({ clientUuid: 'uuid-1', serverId: 44 }),
      createRecord({ clientUuid: 'uuid-2', serverId: 45 }),
    ])
    await flushPromises()

    let releaseMirror: () => void = () => undefined
    page.deps.updateImageUrl.mockImplementationOnce(
      () => new Promise<void>((resolve) => (releaseMirror = resolve)),
    )
    let releaseSecond: (url: string) => void = () => undefined
    page.deps.uploadImage
      .mockResolvedValueOnce('https://cdn.example/1.png')
      .mockImplementationOnce(() => new Promise<string>((resolve) => (releaseSecond = resolve)))

    const first = page.state.handleUploadImage(localIdOf('uuid-1'), new File(['x'], 'a.png'))
    await flushPromises() // 第一筆 API 完成，卡在本機鏡像
    const second = page.state.handleUploadImage(localIdOf('uuid-2'), new File(['x'], 'b.png'))
    releaseMirror()
    await first

    expect(page.state.uploadingItemId.value).toBe(localIdOf('uuid-2'))
    releaseSecond('https://cdn.example/2.png')
    await second
    expect(page.state.uploadingItemId.value).toBeNull()
  })

  it('L-077：圖片上傳成功但本機鏡像更新失敗時不拋出，且仍解除上傳中狀態', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const page = mountPage([createRecord({ clientUuid: 'uuid-1', serverId: 44 })])
    await flushPromises()
    page.deps.updateImageUrl.mockRejectedValueOnce(new Error('QuotaExceededError'))

    await expect(
      page.state.handleUploadImage(localIdOf('uuid-1'), new File(['x'], 'a.png')),
    ).resolves.toBeUndefined()

    expect(page.state.uploadingItemId.value).toBeNull()
    expect(warnSpy).toHaveBeenCalled()
    warnSpy.mockRestore()
  })

  it('上傳失敗（沒有 url）不 patch 本機鏡像，且仍清除上傳中的 id', async () => {
    const page = mountPage([createRecord({ clientUuid: 'uuid-1', serverId: 44 })])
    await flushPromises()
    page.deps.uploadImage.mockResolvedValue(null)

    await page.state.handleUploadImage(localIdOf('uuid-1'), new File(['x'], 'a.png'))

    expect(page.deps.updateImageUrl).not.toHaveBeenCalled()
    expect(page.state.uploadingItemId.value).toBeNull()
  })
})

describe('useCatalogLibraryPage：新增時一併綁定代表圖片', () => {
  const createdFork = (overrides: Partial<TestItem> = {}): TestItem => ({
    id: 88,
    client_uuid: 'uuid-new',
    name: '新項目',
    score: 3,
    parent_id: 87,
    ...overrides,
  })

  it('線上建立成功後把圖片上傳到公開根項目，並重抓清單', async () => {
    const page = mountPage()
    await flushPromises()
    page.online.fetch.mockClear()
    page.online.submitForm.mockResolvedValue(createdFork())
    const file = new File(['x'], 'a.png', { type: 'image/png' })

    expect(page.state.canAttachImageOnCreate.value).toBe(true)
    await page.state.submitForm({ name: '新項目', score: 3 }, file)

    expect(page.deps.uploadImage).toHaveBeenCalledWith(87, file)
    expect(page.online.fetch).toHaveBeenCalledTimes(1)
    expect(page.state.uploadingItemId.value).toBeNull()
  })

  it('回傳項目沒有 parent_id 時退回上傳到它自己', async () => {
    const page = mountPage()
    page.online.submitForm.mockResolvedValue(createdFork({ parent_id: null }))

    await page.state.submitForm({ name: '新項目', score: 3 }, new File(['x'], 'a.png'))

    expect(page.deps.uploadImage).toHaveBeenCalledWith(88, expect.any(File))
  })

  it('建立失敗或沒選圖片時不上傳', async () => {
    const page = mountPage()
    page.online.submitForm.mockResolvedValue(null)
    await page.state.submitForm({ name: '新項目', score: 3 }, new File(['x'], 'a.png'))

    page.online.submitForm.mockResolvedValue(createdFork())
    await page.state.submitForm({ name: '新項目', score: 3 }, null)

    expect(page.deps.uploadImage).not.toHaveBeenCalled()
  })

  it('上傳失敗不重抓清單，已建立的項目保留', async () => {
    const page = mountPage()
    await flushPromises()
    page.online.fetch.mockClear()
    page.online.submitForm.mockResolvedValue(createdFork())
    page.deps.uploadImage.mockResolvedValue(null)

    await page.state.submitForm({ name: '新項目', score: 3 }, new File(['x'], 'a.png'))

    expect(page.online.fetch).not.toHaveBeenCalled()
  })

  it('沒有上傳權限時不能附圖，也不會上傳', async () => {
    mocks.hasModule.mockReturnValue(false)
    const page = mountPage()
    page.online.submitForm.mockResolvedValue(createdFork())

    expect(page.state.canAttachImageOnCreate.value).toBe(false)
    await page.state.submitForm({ name: '新項目', score: 3 }, new File(['x'], 'a.png'))

    expect(page.deps.uploadImage).not.toHaveBeenCalled()
  })

  it('本機優先模式且模組未同步時建立的是本機草稿，不能附圖', async () => {
    mocks.shouldUseLocalMirror.value = true
    const page = mountPage()
    await flushPromises()

    expect(page.state.canAttachImageOnCreate.value).toBe(false)
    await page.state.submitForm({ name: '新項目', score: 3 }, new File(['x'], 'a.png'))

    expect(page.online.submitForm).not.toHaveBeenCalled()
    expect(page.deps.uploadImage).not.toHaveBeenCalled()
  })
})

describe('useCatalogLibraryPage：本機優先模式、連線正常時的線上優先新增', () => {
  beforeEach(() => {
    mocks.shouldUseLocalMirror.value = true
    mocks.mode.value = 'synced'
  })

  it('可以附圖；建立成功後圖片傳到公開根項目，url patch 回本機鏡像並關閉對話框', async () => {
    const page = mountPage()
    await flushPromises()
    page.sync.createOnlineFirst.mockResolvedValue({
      status: 'synced',
      record: createRecord({ clientUuid: 'uuid-new', serverId: 88, parentId: 87 }),
    })
    page.online.showFormDialog.value = true
    const file = new File(['x'], 'a.png', { type: 'image/png' })

    expect(page.state.canAttachImageOnCreate.value).toBe(true)
    await page.state.submitForm({ name: '新項目', score: 3 }, file)

    expect(page.sync.createOnlineFirst).toHaveBeenCalledWith({ name: '新項目', score: 3 })
    expect(page.sync.createOffline).not.toHaveBeenCalled()
    expect(page.online.submitForm).not.toHaveBeenCalled()
    expect(page.deps.uploadImage).toHaveBeenCalledWith(87, file)
    expect(page.deps.updateImageUrl).toHaveBeenCalledWith('uuid-new', 'https://cdn.example/new.png')
    expect(page.online.showFormDialog.value).toBe(false)
  })

  it('伺服器拒絕時對話框保持開啟，不上傳圖片', async () => {
    const page = mountPage()
    await flushPromises()
    page.sync.createOnlineFirst.mockResolvedValue({ status: 'rejected', error: new Error('x') })
    page.online.showFormDialog.value = true

    await page.state.submitForm({ name: '新項目', score: 3 }, new File(['x'], 'a.png'))

    expect(page.online.showFormDialog.value).toBe(true)
    expect(page.deps.uploadImage).not.toHaveBeenCalled()
    expect(page.state.isFormSubmitting.value).toBe(false)
  })

  it('模組未同步（本機限定）時不能附圖，新增走本機草稿', async () => {
    mocks.mode.value = 'local_only_by_choice'
    const page = mountPage()
    await flushPromises()

    expect(page.state.canAttachImageOnCreate.value).toBe(false)
    await page.state.submitForm({ name: '新項目', score: 3 }, new File(['x'], 'a.png'))

    expect(page.sync.createOnlineFirst).not.toHaveBeenCalled()
    expect(page.sync.createOffline).toHaveBeenCalledTimes(1)
    expect(page.deps.uploadImage).not.toHaveBeenCalled()
  })
})
