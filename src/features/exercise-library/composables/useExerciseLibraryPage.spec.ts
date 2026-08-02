import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  shouldUseLocalMirror: { value: false },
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

vi.mock('@/core/offline/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({ shouldReadLocalMirror: mocks.shouldUseLocalMirror }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: { id: 1 } }),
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
    mocks.searchOffline.mockResolvedValue([])
    mocks.listOffline.mockResolvedValue([])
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
})
