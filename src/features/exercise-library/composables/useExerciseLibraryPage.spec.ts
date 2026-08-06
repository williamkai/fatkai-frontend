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
    syncNow: mocks.syncNow,
  }),
}))

vi.mock('../offline/mirrorRepository', () => ({
  getByClientUuid: mocks.getByClientUuid,
  removeByClientUuid: mocks.removeByClientUuid,
}))

vi.mock('@/features/workout-log/offline/mirrorRepository', () => ({
  isExerciseReferencedLocally: mocks.isExerciseReferencedLocally,
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
}))

vi.mock('@/core/offline/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({ shouldReadLocalMirror: mocks.shouldUseLocalMirror }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: mocks.authUser }),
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

  it('openEdit 只跳提示，不呼叫線上 openEdit', async () => {
    const page = mountPage()
    await flushPromises()

    page.state.openEdit(createExercise())

    expect(mocks.openEdit).not.toHaveBeenCalled()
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

  it('handleDelete：已推送過的目錄項目不允許離線刪除，不彈確認框', async () => {
    mocks.listOffline.mockResolvedValue([
      createExerciseRecord({ clientUuid: 'synced-1', serverId: 99, syncStatus: 'synced' }),
    ])
    const page = mountPage()
    await flushPromises()
    const id = page.state.exerciseList.value[0]!.id

    const result = await page.state.handleDelete(id)

    expect(result).toBe(false)
    expect(mocks.confirmAndDelete).not.toHaveBeenCalled()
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
