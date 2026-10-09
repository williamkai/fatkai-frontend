import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ExerciseCatalogMirrorRecord } from '../offline/types'
import type { CreateExerciseData, ExerciseItem } from '../types'
import { useExerciseLibraryPage, type UseExerciseLibraryPageReturn } from './useExerciseLibraryPage'

const mocks = vi.hoisted(() => ({
  useExerciseList: vi.fn(),
  fetchExercises: vi.fn(),
  handleSearch: vi.fn(),
  changePage: vi.fn(),
  handleDelete: vi.fn(),
  openCreate: vi.fn(),
  openEdit: vi.fn(),
  submitForm: vi.fn(),
  searchOffline: vi.fn(),
  listOffline: vi.fn(),
  createOffline: vi.fn(),
  updateOffline: vi.fn(),
  syncNow: vi.fn(),
  getByClientUuid: vi.fn(),
  removeByClientUuid: vi.fn(),
  isExerciseReferencedLocally: vi.fn(),
  confirmAndDelete: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  shouldUseLocalMirror: { value: false },
  // 刻意設成跟任何測試資料的 creatorId 都對不上（模擬 GET /v1/users/me 遺漏 id 欄位、
  // authStore.user.id 被 undefined 蓋掉的既有 bug），驗證 isMineLocally 不再依賴這個值。
  authUser: { id: undefined as number | undefined },
  hasModule: vi.fn(),
  uploadImage: vi.fn(),
  updateImageUrl: vi.fn(),
}))

vi.mock('./useExerciseList', () => ({
  useExerciseList: mocks.useExerciseList,
}))

vi.mock('./useExerciseCatalogSync', () => ({
  useExerciseCatalogSync: () => ({
    isOnline: ref(true),
    isSyncing: ref(false),
    searchOffline: mocks.searchOffline,
    listOffline: mocks.listOffline,
    createOffline: mocks.createOffline,
    updateOffline: mocks.updateOffline,
    syncNow: mocks.syncNow,
  }),
}))

vi.mock('../offline/mirrorRepository', () => ({
  getByClientUuid: mocks.getByClientUuid,
  removeByClientUuid: mocks.removeByClientUuid,
  updateImageUrl: mocks.updateImageUrl,
}))

vi.mock('@/features/workout-log/offline/mirrorRepository', () => ({
  isExerciseReferencedLocally: mocks.isExerciseReferencedLocally,
  listUsedExerciseServerIds: async () => new Set<number>(),
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
}))

vi.mock('@/offline/mode/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({
    shouldReadLocalMirror: mocks.shouldUseLocalMirror,
    // 這份測試的新增一律走本機草稿；本機優先模式下的線上優先新增見 useCatalogLocalFirstCreate.spec.ts
    mode: { value: 'local_only_by_choice' },
  }),
}))

vi.mock('@/stores/serverAvailability', () => ({
  useServerAvailabilityStore: () => ({ isServerAvailable: true, markServerUnavailable: vi.fn() }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: mocks.authUser, hasModule: mocks.hasModule }),
}))

vi.mock('../api', () => ({
  exerciseAPI: { uploadImage: mocks.uploadImage },
}))

vi.mock('element-plus', () => ({
  ElMessage: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}))

function createExercise(overrides: Partial<ExerciseItem> = {}): ExerciseItem {
  return {
    id: 1,
    client_uuid: 'exercise-client-uuid-1',
    updated_at: '2026-01-01T00:00:00Z',
    name: '槓鈴臥推',
    part: '胸',
    exercise_type: '自由重量',
    description: null,
    image_url: null,
    is_public: true,
    creator_id: null,
    parent_id: null,
    ...overrides,
  }
}

function createExerciseRecord(
  overrides: Partial<ExerciseCatalogMirrorRecord> = {},
): ExerciseCatalogMirrorRecord {
  return {
    clientUuid: 'exercise-1',
    serverId: 20,
    name: '槓鈴臥推',
    part: '胸',
    exerciseType: '自由重量',
    description: null,
    isPublic: true,
    creatorId: null,
    parentId: null,
    imageUrl: null,
    syncStatus: 'synced',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

interface Mounted {
  state: UseExerciseLibraryPageReturn
  exerciseList: ReturnType<typeof ref<ExerciseItem[]>>
  editingItem: ReturnType<typeof ref<ExerciseItem | null>>
  unmount: () => void
}

function mountPage(): Mounted {
  const exerciseList = ref<ExerciseItem[]>([])
  const editingItem = ref<ExerciseItem | null>(null)
  mocks.useExerciseList.mockReturnValue({
    exerciseList,
    totalItems: ref(0),
    queryParams: reactive({ keyword: '', page: 1, per_page: 12, scope: 'smart' }),
    fetchExercises: mocks.fetchExercises,
    handleSearch: mocks.handleSearch,
    handleSortChange: mocks.handleSearch,
    changePage: mocks.changePage,
    handleDelete: mocks.handleDelete,
    isLoading: ref(false),
    showFormDialog: ref(false),
    editingItem,
    isFormSubmitting: ref(false),
    openCreate: mocks.openCreate,
    openEdit: mocks.openEdit,
    submitForm: mocks.submitForm,
  })

  let captured: UseExerciseLibraryPageReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useExerciseLibraryPage()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useExerciseLibraryPage did not initialize')
  return { state: captured, exerciseList, editingItem, unmount: () => wrapper.unmount() }
}

describe('useExerciseLibraryPage（shouldReadLocalMirror = false：線上路徑）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.shouldUseLocalMirror.value = false
    mocks.authUser.id = undefined
    mocks.fetchExercises.mockResolvedValue(undefined)
    mocks.handleDelete.mockResolvedValue(true)
  })

  it('掛載時呼叫線上 fetchExercises，不查本地目錄快取', async () => {
    mountPage()
    await flushPromises()

    expect(mocks.fetchExercises).toHaveBeenCalledTimes(1)
    expect(mocks.listOffline).not.toHaveBeenCalled()
  })

  it('openEdit／handleDelete／submitForm 都委派線上 composable', async () => {
    const page = mountPage()
    const exercise = createExercise()

    page.state.openEdit(exercise)
    expect(mocks.openEdit).toHaveBeenCalledWith(exercise)

    await page.state.handleDelete(exercise.id)
    expect(mocks.handleDelete).toHaveBeenCalledWith(exercise.id)

    const payload: CreateExerciseData = { name: '深蹲', part: '腿' }
    await page.state.submitForm(payload)
    expect(mocks.submitForm).toHaveBeenCalledWith(payload)
    expect(mocks.createOffline).not.toHaveBeenCalled()
  })
})

describe('useExerciseLibraryPage（shouldReadLocalMirror = true：離線瀏覽本機資料）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.shouldUseLocalMirror.value = true
    mocks.authUser.id = undefined
    mocks.searchOffline.mockResolvedValue([])
    mocks.listOffline.mockResolvedValue([])
    mocks.isExerciseReferencedLocally.mockResolvedValue(false)
    mocks.confirmAndDelete.mockImplementation(async (run: () => Promise<boolean | void>) => {
      const outcome = await run()
      return outcome !== false
    })
  })

  it('掛載時查本地目錄快取（listOffline），不呼叫線上 fetchExercises', async () => {
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid: 'exercise-1',
        serverId: 20,
        name: '槓鈴臥推',
        part: '胸',
        exerciseType: '自由重量',
        description: null,
        isPublic: true,
        creatorId: null,
        parentId: null,
        imageUrl: null,
        syncStatus: 'synced',
      },
    ])
    const page = mountPage()
    await flushPromises()

    expect(mocks.listOffline).toHaveBeenCalledTimes(1)
    expect(mocks.fetchExercises).not.toHaveBeenCalled()
    expect(page.state.exerciseList.value.map((e) => e.name)).toEqual(['槓鈴臥推'])
    page.unmount()
  })

  it('openEdit：已同步項目解析出真正的 serverId 後才呼叫線上 openEdit', async () => {
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({ clientUuid: 'exercise-client-uuid-1', serverId: 42 }),
    ])
    const page = mountPage()
    await flushPromises()

    page.state.openEdit(createExercise({ id: -123, client_uuid: 'exercise-client-uuid-1' }))

    expect(mocks.openEdit).toHaveBeenCalledWith(
      expect.objectContaining({ id: 42, client_uuid: 'exercise-client-uuid-1' }),
    )
  })

  it('openEdit：本機草稿（serverId 為 null）維持原本的合成 id，讓 submitForm 走本機編輯', async () => {
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({ clientUuid: 'exercise-client-uuid-1', serverId: null }),
    ])
    const page = mountPage()
    await flushPromises()

    page.state.openEdit(createExercise({ id: -123, client_uuid: 'exercise-client-uuid-1' }))

    expect(mocks.openEdit).toHaveBeenCalledWith(
      expect.objectContaining({ id: -123, client_uuid: 'exercise-client-uuid-1' }),
    )
  })

  it('handleDelete 只跳提示並回傳 false，不呼叫線上 handleDelete', async () => {
    const page = mountPage()
    await flushPromises()

    const result = await page.state.handleDelete(1)

    expect(result).toBe(false)
    expect(mocks.handleDelete).not.toHaveBeenCalled()
  })

  it('新增時改呼叫 createOffline（本機儲存，未同步），不打線上 API', async () => {
    mocks.createOffline.mockResolvedValue({
      clientUuid: 'exercise-new',
      serverId: null,
      name: '深蹲',
      part: '腿',
      exerciseType: null,
      description: null,
      isPublic: true,
      creatorId: null,
      parentId: null,
      imageUrl: null,
      syncStatus: 'pending_create',
    })
    const page = mountPage()
    await flushPromises()
    const payload: CreateExerciseData = { name: '深蹲', part: '腿' }

    await page.state.submitForm(payload)

    expect(mocks.createOffline).toHaveBeenCalledWith(
      expect.objectContaining({ name: '深蹲', part: '腿' }),
    )
    expect(mocks.submitForm).not.toHaveBeenCalled()
  })

  it('編輯既有項目時（editingItem 已設定）仍委派線上 submitForm', async () => {
    const page = mountPage()
    await flushPromises()
    page.editingItem.value = createExercise({ id: 5 })
    const payload: CreateExerciseData = { name: '槓鈴臥推', part: '胸' }

    await page.state.submitForm(payload)

    expect(mocks.submitForm).toHaveBeenCalledWith(payload)
    expect(mocks.createOffline).not.toHaveBeenCalled()
  })

  it('submitForm：editingItem.id 為負（本機草稿）時走本機編輯，不呼叫線上 submitForm', async () => {
    const page = mountPage()
    await flushPromises()
    page.editingItem.value = createExercise({ id: -123, client_uuid: 'draft-1' })
    const payload: CreateExerciseData = { name: '改名後的動作', part: '腿' }

    await page.state.submitForm(payload)

    expect(mocks.updateOffline).toHaveBeenCalledWith(
      'draft-1',
      expect.objectContaining({ name: '改名後的動作', part: '腿' }),
    )
    expect(mocks.submitForm).not.toHaveBeenCalled()
  })

  it('submitForm：已同步項目線上編輯成功後，直接 patch 本機鏡像那一列，不用再打一次同步 API', async () => {
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({ clientUuid: 'synced-1', serverId: 42 }),
    ])
    const page = mountPage()
    await flushPromises()
    page.state.openEdit(createExercise({ id: -999, client_uuid: 'synced-1' }))
    // useExerciseList.ts 的 openEdit 真正實作會把傳入的 item 存進 editingItem；useExerciseList
    // 整支在這裡被 mock 掉，呼叫 mocks.openEdit 不會有這個副作用，手動模擬同一件事才能繼續測 submitForm
    page.editingItem.value = createExercise({ id: 42, client_uuid: 'synced-1' })
    const payload: CreateExerciseData = { name: '線上編輯後的名稱', part: '背' }

    await page.state.submitForm(payload)

    expect(mocks.submitForm).toHaveBeenCalledWith(payload)
    expect(mocks.updateOffline).toHaveBeenCalledWith(
      'synced-1',
      expect.objectContaining({ name: '線上編輯後的名稱', part: '背' }),
    )
    expect(mocks.listOffline).toHaveBeenCalledTimes(2)
  })

  it('submitForm：本機模式開過 A 的編輯框後切回線上模式，編輯 B 成功時不會把 B 的內容 patch 到 A', async () => {
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({ clientUuid: 'synced-1', serverId: 42 }),
    ])
    const page = mountPage()
    await flushPromises()
    // 本機模式開 A 的編輯框後取消（沒送出）
    page.state.openEdit(createExercise({ id: -999, client_uuid: 'synced-1' }))
    // 伺服器恢復可用，頁面切回線上模式後改編輯 B
    mocks.shouldUseLocalMirror.value = false
    const itemB = createExercise({ id: 55, client_uuid: 'online-b' })
    page.state.openEdit(itemB)
    page.editingItem.value = itemB

    await page.state.submitForm({ name: 'B 的新名稱', part: '腿' })

    expect(mocks.submitForm).toHaveBeenCalledTimes(1)
    expect(mocks.updateOffline).not.toHaveBeenCalled()
  })

  it('submitForm：已同步項目線上編輯失敗（表單仍開著）時，不 patch 本機鏡像', async () => {
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({ clientUuid: 'synced-1', serverId: 42 }),
    ])
    const page = mountPage()
    await flushPromises()
    page.state.openEdit(createExercise({ id: -999, client_uuid: 'synced-1' }))
    page.editingItem.value = createExercise({ id: 42, client_uuid: 'synced-1' })
    // useExerciseList.ts 的 submitForm 失敗時不會把 showFormDialog 設回 false；這裡手動模擬那個結果
    page.state.showFormDialog.value = true
    const payload: CreateExerciseData = { name: '不會被套用的名稱', part: '胸' }

    await page.state.submitForm(payload)

    expect(mocks.updateOffline).not.toHaveBeenCalled()
  })

  it('本機優先模式排序：依 sort_by/order 對 updated_at／name／part 排序，對照 ExerciseListToolbar.vue 實際會送出的 3 種選項', async () => {
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({
        clientUuid: 'a',
        name: 'B深蹲',
        part: '腿',
        updatedAt: '2026-01-01T00:00:00Z',
      }),
      createExerciseRecord({
        clientUuid: 'b',
        name: 'A臥推',
        part: '胸',
        updatedAt: '2026-03-01T00:00:00Z',
      }),
      createExerciseRecord({
        clientUuid: 'c',
        name: 'C肩推',
        part: '肩',
        updatedAt: '2026-02-01T00:00:00Z',
      }),
    ])
    const page = mountPage()
    await flushPromises()

    // 預設 updated_at desc（最近更新在前）
    expect(page.state.exerciseList.value.map((e) => e.client_uuid)).toEqual(['b', 'c', 'a'])

    page.state.queryParams.sort_by = 'name'
    page.state.queryParams.order = 'asc'
    page.state.handleSearch()
    await flushPromises()
    expect(page.state.exerciseList.value.map((e) => e.client_uuid)).toEqual(['b', 'a', 'c'])

    page.state.queryParams.sort_by = 'part'
    page.state.queryParams.order = 'desc'
    page.state.handleSearch()
    await flushPromises()
    expect(page.state.exerciseList.value.map((e) => e.client_uuid)).toEqual(['a', 'b', 'c'])
  })

  it('本機優先模式排序：updated_at 缺值的舊資料當最舊處理，不會排序時噴例外', async () => {
    const missingDate = createExerciseRecord({ clientUuid: 'missing-date' })
    // 本次排序功能上線前就存在、還沒被下一次 pull/push/patch 覆蓋過的舊資料，Dexie 是無 schema
    // 儲存，實際可能真的缺這個欄位；用 delete 模擬，而不是型別上假裝允許 undefined。
    delete (missingDate as Partial<ExerciseCatalogMirrorRecord>).updatedAt
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({ clientUuid: 'has-date', updatedAt: '2026-01-01T00:00:00Z' }),
      missingDate,
    ])
    const page = mountPage()
    await flushPromises()

    expect(page.state.exerciseList.value.map((e) => e.client_uuid)).toEqual([
      'has-date',
      'missing-date',
    ])
  })

  it('scope 篩選不依賴 authStore.user.id：私人項目與本機草稿一律算「我的」', async () => {
    // authUser.id 維持 beforeEach 設的 undefined，模擬 GET /v1/users/me 遺漏 id 的既有 bug；
    // pull sync 已經只會同步「公開項目 OR 自己的私人項目」下來，所以私人項目一定是自己的。
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({ clientUuid: 'public-other', isPublic: true, creatorId: 999 }),
      createExerciseRecord({ clientUuid: 'private-mine', isPublic: false, creatorId: 5 }),
      createExerciseRecord({
        clientUuid: 'draft-mine',
        serverId: null,
        isPublic: true,
        creatorId: null,
        syncStatus: 'pending_create',
      }),
    ])
    const page = mountPage()
    await flushPromises()

    page.state.queryParams.scope = 'mine'
    page.state.handleSearch()
    await flushPromises()
    expect(page.state.exerciseList.value.map((e) => e.client_uuid).sort()).toEqual(
      ['draft-mine', 'private-mine'].sort(),
    )

    // all 是「所有公開」∪「我的私人」的聯集，private-mine 不會因為是私人就被排除在 all 之外
    page.state.queryParams.scope = 'all'
    page.state.handleSearch()
    await flushPromises()
    expect(page.state.exerciseList.value.map((e) => e.client_uuid).sort()).toEqual(
      ['draft-mine', 'private-mine', 'public-other'].sort(),
    )

    page.unmount()
  })

  it('mine scope 對照後端 _filter_mine_scope：我的私人 + 自己建立但還沒被自己 fork 過的公開項目（authStore.user.id 可靠時）', async () => {
    mocks.authUser.id = 5
    mocks.listOffline.mockResolvedValue([
      // 舊資料：建立即分支邏輯上線前，自己建立的公開項目，至今還沒被自己 fork 過
      createExerciseRecord({
        clientUuid: 'my-public-unforked',
        serverId: 70,
        isPublic: true,
        creatorId: 5,
      }),
      // 別人建立的公開項目，即使 authStore.user.id 可靠也不該算進 mine
      createExerciseRecord({
        clientUuid: 'other-public',
        serverId: 71,
        isPublic: true,
        creatorId: 999,
      }),
      createExerciseRecord({
        clientUuid: 'my-private',
        serverId: 72,
        isPublic: false,
        creatorId: 5,
      }),
    ])
    const page = mountPage()
    await flushPromises()

    page.state.queryParams.scope = 'mine'
    page.state.handleSearch()
    await flushPromises()
    expect(page.state.exerciseList.value.map((e) => e.client_uuid).sort()).toEqual(
      ['my-private', 'my-public-unforked'].sort(),
    )

    page.unmount()
  })

  it('smart：同一建立者大量公開資料較新時，私人 Fork 仍在第一頁', async (): Promise<void> => {
    mocks.authUser.id = 5
    const imported = Array.from(
      { length: 25 },
      (_: unknown, index: number): ExerciseCatalogMirrorRecord =>
        createExerciseRecord({
          clientUuid: `imported-${index}`,
          serverId: 200 + index,
          creatorId: 5,
          updatedAt: '2026-01-03T00:00:00Z',
        }),
    )
    mocks.listOffline.mockResolvedValue([
      ...imported,
      createExerciseRecord({
        clientUuid: 'my-fork',
        serverId: 101,
        isPublic: false,
        creatorId: 5,
        parentId: 50,
        updatedAt: '2026-01-01T00:00:00Z',
      }),
      createExerciseRecord({
        clientUuid: 'forked-source',
        serverId: 50,
        creatorId: 5,
      }),
    ])
    const page = mountPage()
    await flushPromises()

    expect(page.state.totalItems.value).toBe(26)
    expect(page.state.exerciseList.value[0]!.client_uuid).toBe('my-fork')
    expect(page.state.exerciseList.value).toHaveLength(12)
    page.state.changePage(2)
    expect(page.state.exerciseList.value[0]!.client_uuid).toBe('imported-13')
    page.state.queryParams.mine_first = false
    page.state.changePage(1)
    expect(page.state.exerciseList.value[0]!.client_uuid).toBe('imported-24')
    page.unmount()
  })

  it('smart scope 對照後端 _filter_smart_scope：我的私人項目 + 排除掉我已經 fork 過來源的公開項目', async () => {
    mocks.listOffline.mockResolvedValue([
      // 我自己 fork 出來的私人項目，parentId 指向下面那筆「已被我 fork」的公開來源
      createExerciseRecord({
        clientUuid: 'my-fork',
        serverId: 101,
        isPublic: false,
        creatorId: 5,
        parentId: 50,
      }),
      // 這筆公開項目已經被我 fork 過（serverId === my-fork 的 parentId），smart 應該排除它
      createExerciseRecord({
        clientUuid: 'forked-source',
        serverId: 50,
        isPublic: true,
        creatorId: 1,
      }),
      // 這筆公開項目我還沒 fork 過，smart 應該保留
      createExerciseRecord({
        clientUuid: 'not-forked',
        serverId: 60,
        isPublic: true,
        creatorId: 1,
      }),
    ])
    const page = mountPage()
    await flushPromises()

    // 預設就是 smart（見 localQueryParams 初始值），不用再切
    expect(page.state.exerciseList.value.map((e) => e.client_uuid).sort()).toEqual(
      ['my-fork', 'not-forked'].sort(),
    )

    page.unmount()
  })

  it('handleDelete：從未推送且沒有本機訓練紀錄引用的草稿，確認後直接刪除本機列', async () => {
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({
        clientUuid: 'draft-1',
        serverId: null,
        syncStatus: 'pending_create',
      }),
    ])
    mocks.isExerciseReferencedLocally.mockResolvedValue(false)
    mocks.getByClientUuid.mockResolvedValue(
      createExerciseRecord({ clientUuid: 'draft-1', serverId: null, syncStatus: 'pending_create' }),
    )
    const page = mountPage()
    await flushPromises()
    const id = page.state.exerciseList.value[0]!.id

    const result = await page.state.handleDelete(id)

    expect(result).toBe(true)
    expect(mocks.confirmAndDelete).toHaveBeenCalledTimes(1)
    expect(mocks.removeByClientUuid).toHaveBeenCalledWith('draft-1')
    expect(mocks.listOffline).toHaveBeenCalledTimes(2) // 初次載入 + 刪除後 refreshLocal
  })

  it('handleDelete：已同步項目改走線上刪除（用真正的 serverId），成功後同步移除本機快取那一列', async () => {
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({ clientUuid: 'synced-1', serverId: 99, syncStatus: 'synced' }),
    ])
    mocks.handleDelete.mockResolvedValue(true)
    const page = mountPage()
    await flushPromises()
    const id = page.state.exerciseList.value[0]!.id

    const result = await page.state.handleDelete(id)

    expect(result).toBe(true)
    expect(mocks.handleDelete).toHaveBeenCalledWith(99)
    expect(mocks.removeByClientUuid).toHaveBeenCalledWith('synced-1')
  })

  it('handleDelete：已同步項目線上刪除失敗（或使用者取消）時，不動本機快取', async () => {
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({ clientUuid: 'synced-1', serverId: 99, syncStatus: 'synced' }),
    ])
    mocks.handleDelete.mockResolvedValue(false)
    const page = mountPage()
    await flushPromises()
    const id = page.state.exerciseList.value[0]!.id

    const result = await page.state.handleDelete(id)

    expect(result).toBe(false)
    expect(mocks.removeByClientUuid).not.toHaveBeenCalled()
  })

  it('handleDelete：從未推送但被本機訓練紀錄引用中的草稿，不允許離線刪除', async () => {
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({
        clientUuid: 'draft-in-use',
        serverId: null,
        syncStatus: 'pending_create',
      }),
    ])
    mocks.isExerciseReferencedLocally.mockResolvedValue(true)
    const page = mountPage()
    await flushPromises()
    const id = page.state.exerciseList.value[0]!.id

    const result = await page.state.handleDelete(id)

    expect(result).toBe(false)
    expect(mocks.confirmAndDelete).not.toHaveBeenCalled()
    expect(mocks.removeByClientUuid).not.toHaveBeenCalled()
  })
})

describe('useExerciseLibraryPage（canUploadImage／handleUploadImage）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fetchExercises.mockResolvedValue(undefined)
  })

  it('線上模式且 EXERCISE_LIB／FILES 都開通時可以上傳圖片', async () => {
    mocks.shouldUseLocalMirror.value = false
    mocks.hasModule.mockReturnValue(true)
    const page = mountPage()
    await flushPromises()

    expect(page.state.canUploadImage('any-client-uuid')).toBe(true)
  })

  it('線上模式但缺其中一個模組時不能上傳圖片', async () => {
    mocks.shouldUseLocalMirror.value = false
    mocks.hasModule.mockImplementation((code: string) => code === 'EXERCISE_LIB')
    const page = mountPage()
    await flushPromises()

    expect(page.state.canUploadImage('any-client-uuid')).toBe(false)
  })

  it('本機優先模式下，還沒推送的本機草稿（serverId 為 null）不能上傳圖片', async () => {
    mocks.shouldUseLocalMirror.value = true
    mocks.hasModule.mockReturnValue(true)
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({ clientUuid: 'draft-1', serverId: null }),
    ])
    const page = mountPage()
    await flushPromises()

    expect(page.state.canUploadImage('draft-1')).toBe(false)
  })

  it('本機優先模式下，已同步項目（有真正的 serverId）可以上傳圖片', async () => {
    mocks.shouldUseLocalMirror.value = true
    mocks.hasModule.mockReturnValue(true)
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({ clientUuid: 'exercise-1', serverId: 20 }),
    ])
    const page = mountPage()
    await flushPromises()

    expect(page.state.canUploadImage('exercise-1')).toBe(true)
  })

  it('線上模式：handleUploadImage 委派 exerciseAPI.uploadImage，成功後樂觀更新對應項目', async () => {
    mocks.shouldUseLocalMirror.value = false
    mocks.hasModule.mockReturnValue(true)
    mocks.uploadImage.mockResolvedValue({
      result: true,
      data: { id: 9, url: '/uploads/new.png', filename: 'photo.png' },
    })
    const page = mountPage()
    await flushPromises()
    page.exerciseList.value = [createExercise({ id: 1 })]

    await page.state.handleUploadImage(1, new File(['bytes'], 'photo.png', { type: 'image/png' }))

    expect(mocks.uploadImage).toHaveBeenCalledWith(1, expect.any(File))
    expect(page.exerciseList.value[0]?.image_url).toBe('/uploads/new.png')
    expect(mocks.updateImageUrl).not.toHaveBeenCalled()
  })

  it('本機優先模式：handleUploadImage 換成真正的 serverId 上傳，成功後 patch 回本機鏡像', async () => {
    mocks.shouldUseLocalMirror.value = true
    mocks.hasModule.mockReturnValue(true)
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({ clientUuid: 'exercise-1', serverId: 20 }),
    ])
    mocks.uploadImage.mockResolvedValue({
      result: true,
      data: { id: 20, url: '/uploads/new.png', filename: 'photo.png' },
    })
    const page = mountPage()
    await flushPromises()
    const localId = page.state.exerciseList.value[0]?.id
    if (localId === undefined) throw new Error('local exercise list is empty')

    await page.state.handleUploadImage(
      localId,
      new File(['bytes'], 'photo.png', { type: 'image/png' }),
    )

    expect(mocks.uploadImage).toHaveBeenCalledWith(20, expect.any(File))
    expect(mocks.updateImageUrl).toHaveBeenCalledWith('exercise-1', '/uploads/new.png')
    expect(mocks.listOffline).toHaveBeenCalledTimes(2)
  })
})
