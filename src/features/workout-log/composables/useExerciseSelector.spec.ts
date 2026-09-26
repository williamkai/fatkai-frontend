import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateExerciseData, ExerciseQueryParams } from '@/features/exercise-library/types'
import { createExerciseItem } from '../test/fixtures'
import { useExerciseSelector, type UseExerciseSelectorReturn } from './useExerciseSelector'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  fetchExercises: vi.fn(),
  flush: vi.fn(),
  openCreate: vi.fn(),
  schedule: vi.fn(),
  submitForm: vi.fn(),
  success: vi.fn(),
  useExerciseList: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  // 兩個 describe 各自在 beforeEach 設一次，不在測試中途改值。
  shouldUseLocalMirror: { value: false },
  searchOffline: vi.fn(),
  listOffline: vi.fn(),
  createOffline: vi.fn(),
  uploadImage: vi.fn(),
}))

vi.mock('@/features/exercise-library/composables/useExerciseList', () => ({
  useExerciseList: () => mocks.useExerciseList(),
}))

vi.mock('@/offline/mode/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({
    shouldReadLocalMirror: mocks.shouldUseLocalMirror,
    // 這份測試的新增一律走本機草稿；本機優先模式下的線上優先新增見 useCatalogLocalFirstCreate.spec.ts
    mode: { value: 'local_only_by_choice' },
  }),
}))

vi.mock('@/features/exercise-library/composables/useExerciseCatalogSync', () => ({
  useExerciseCatalogSync: () => ({
    searchOffline: mocks.searchOffline,
    listOffline: mocks.listOffline,
    createOffline: mocks.createOffline,
  }),
}))

vi.mock('@/stores/serverAvailability', () => ({
  useServerAvailabilityStore: () => ({ isServerAvailable: true, markServerUnavailable: vi.fn() }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: { id: 1 }, hasModule: () => true }),
}))

vi.mock('@/features/exercise-library/composables/useExerciseImageUpload', () => ({
  useExerciseImageUpload: () => ({
    uploadImage: mocks.uploadImage,
    isUploading: { value: false },
    isOnline: { value: true },
  }),
}))

vi.mock('@/composables/useDebouncedCallback', () => ({
  useDebouncedCallback: () => ({
    cancel: vi.fn(),
    flush: mocks.flush,
    schedule: mocks.schedule,
  }),
}))

vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success },
}))

interface OnlineState {
  changePage: typeof mocks.changePage
  exerciseList: ReturnType<typeof ref<ReturnType<typeof createExerciseItem>[]>>
  fetchExercises: typeof mocks.fetchExercises
  handleSearch: () => void
  isFormSubmitting: ReturnType<typeof ref<boolean>>
  isLoading: ReturnType<typeof ref<boolean>>
  openCreate: typeof mocks.openCreate
  queryParams: ExerciseQueryParams
  showFormDialog: ReturnType<typeof ref<boolean>>
  submitForm: typeof mocks.submitForm
  totalItems: ReturnType<typeof ref<number>>
}

function createOnlineState(): OnlineState {
  return {
    changePage: mocks.changePage,
    exerciseList: ref([createExerciseItem()]),
    fetchExercises: mocks.fetchExercises,
    handleSearch: vi.fn(),
    isFormSubmitting: ref(false),
    isLoading: ref(false),
    openCreate: mocks.openCreate,
    queryParams: reactive({
      keyword: '',
      page: 1,
      per_page: 12,
      scope: 'smart',
    }),
    showFormDialog: ref(false),
    submitForm: mocks.submitForm,
    totalItems: ref(1),
  }
}

interface MountedSelector {
  state: UseExerciseSelectorReturn
  visible: ReturnType<typeof ref<boolean>>
  unmount: () => void
}

function mountSelector(initialVisible = false): MountedSelector {
  const visible = ref(initialVisible)
  let captured: UseExerciseSelectorReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useExerciseSelector(visible)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useExerciseSelector did not initialize')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
    visible,
  }
}

describe('useExerciseSelector（shouldUseLocalMirror = false：已同步線上分頁）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.shouldUseLocalMirror.value = false
    mocks.fetchExercises.mockResolvedValue(undefined)
    mocks.submitForm.mockResolvedValue(undefined)
    mocks.searchOffline.mockResolvedValue([])
    mocks.listOffline.mockResolvedValue([])
    mocks.useExerciseList.mockReturnValue(createOnlineState())
  })

  it('開啟時重設搜尋、頁碼與 scope，並委派線上 fetchExercises 一次', async () => {
    const state = createOnlineState()
    state.queryParams.keyword = '舊搜尋'
    state.queryParams.page = 3
    state.queryParams.scope = 'all'
    mocks.useExerciseList.mockReturnValue(state)
    const selector = mountSelector()

    selector.visible.value = true
    await flushPromises()

    expect(selector.state.queryParams).toMatchObject({ keyword: '', page: 1, scope: 'smart' })
    expect(mocks.fetchExercises).toHaveBeenCalledTimes(1)
    selector.unmount()
  })

  it('關閉狀態不會觸發載入', async () => {
    const selector = mountSelector(false)
    await flushPromises()

    expect(mocks.fetchExercises).not.toHaveBeenCalled()
    selector.unmount()
  })

  it('關鍵字輸入採 debounce，清空與部位 chip 立即搜尋（flush）', () => {
    const selector = mountSelector()

    selector.state.onKeywordInput('胸推')
    expect(selector.state.queryParams.keyword).toBe('胸推')
    expect(mocks.schedule).toHaveBeenCalledTimes(1)
    expect(mocks.flush).not.toHaveBeenCalled()

    selector.state.onKeywordInput('')
    expect(selector.state.queryParams.keyword).toBe('')
    expect(mocks.flush).toHaveBeenCalledTimes(1)

    selector.state.handleChipClick('腿')
    expect(selector.state.queryParams.keyword).toBe('腿')
    expect(mocks.flush).toHaveBeenCalledTimes(2)

    // 同一個部位再點一次不重複觸發搜尋
    selector.state.handleChipClick('腿')
    expect(mocks.flush).toHaveBeenCalledTimes(2)

    selector.state.triggerSearch(true)
    expect(mocks.flush).toHaveBeenCalledTimes(3)
    selector.unmount()
  })

  it('不對外提供 scope 切換：新增到訓練任務的挑選流程一律鎖定 smart', () => {
    const selector = mountSelector()
    expect(selector.state).not.toHaveProperty('handleToggleScope')
    selector.unmount()
  })

  it('分頁、開啟建立表單與送出表單皆委派線上 useExerciseList', async () => {
    const selector = mountSelector()

    selector.state.changePage(2)
    expect(mocks.changePage).toHaveBeenCalledWith(2)

    selector.state.openCreate()
    expect(mocks.openCreate).toHaveBeenCalledTimes(1)

    const payload: CreateExerciseData = { name: '肩推', part: '肩' }
    await selector.state.submitForm(payload)

    expect(mocks.submitForm).toHaveBeenCalledWith(payload)
    expect(mocks.createOffline).not.toHaveBeenCalled()
    selector.unmount()
  })

  it('自訂新增時附的圖片會在建立成功後上傳到公開根項目，並重抓清單', async () => {
    mocks.submitForm.mockResolvedValue(createExerciseItem({ id: 88, parent_id: 87 }))
    mocks.uploadImage.mockResolvedValue('/v1/files/public/a.png')
    const selector = mountSelector()
    const file = new File(['x'], 'a.png', { type: 'image/png' })

    expect(selector.state.canAttachImageOnCreate.value).toBe(true)
    await selector.state.submitForm({ name: '肩推', part: '肩' }, file)

    expect(mocks.uploadImage).toHaveBeenCalledWith(87, file)
    expect(mocks.fetchExercises).toHaveBeenCalledTimes(1)
    selector.unmount()
  })
})

describe('useExerciseSelector（shouldUseLocalMirror = true：本機優先分流）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.shouldUseLocalMirror.value = true
    mocks.fetchExercises.mockResolvedValue(undefined)
    mocks.submitForm.mockResolvedValue(undefined)
    mocks.searchOffline.mockResolvedValue([])
    mocks.listOffline.mockResolvedValue([])
    mocks.useExerciseList.mockReturnValue(createOnlineState())
  })

  it('開啟時查本地目錄快取（listOffline），不呼叫線上 fetchExercises', async () => {
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid: 'ex-1',
        name: '深蹲',
        part: '腿',
        exerciseType: '槓鈴',
        creatorId: null,
        isPublic: true,
      },
    ])
    const selector = mountSelector()

    selector.visible.value = true
    await flushPromises()

    expect(mocks.listOffline).toHaveBeenCalledTimes(1)
    expect(mocks.fetchExercises).not.toHaveBeenCalled()
    expect(selector.state.exerciseList.value.map((ex) => ex.name)).toEqual(['深蹲'])
    selector.unmount()
  })

  it('依 scope 分流：mine 只看自己（含本機草稿、不依賴 authStore.user.id），all 是公開聯集我的私人，smart 先我的再補公開', async () => {
    // pull sync 已經只會同步「公開項目 OR 自己的私人項目」下來，本機鏡像裡不可能出現他人的
    // 私人項目；isPublic=false 就代表一定是自己的，不需要（也不該）再比對 authStore.user.id。
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid: 'mine-private',
        name: '我的私人動作',
        part: null,
        creatorId: 1,
        isPublic: false,
        serverId: 10,
        parentId: null,
      },
      {
        clientUuid: 'other-public',
        name: '他人公開動作',
        part: null,
        creatorId: 2,
        isPublic: true,
        serverId: 20,
        parentId: null,
      },
    ])
    const selector = mountSelector()
    selector.visible.value = true
    await flushPromises()

    selector.state.queryParams.scope = 'mine'
    expect(selector.state.exerciseList.value.map((ex) => ex.name)).toEqual(['我的私人動作'])

    // all 是「所有公開」∪「我的私人」的聯集，我的私人動作不會因為是私人就被排除在 all 之外
    selector.state.queryParams.scope = 'all'
    expect(selector.state.exerciseList.value.map((ex) => ex.name).sort()).toEqual(
      ['他人公開動作', '我的私人動作'].sort(),
    )

    selector.state.queryParams.scope = 'smart'
    expect(selector.state.exerciseList.value.map((ex) => ex.name)).toEqual([
      '我的私人動作',
      '他人公開動作',
    ])
    selector.unmount()
  })

  it('mine scope 額外納入「自己建立、但還沒被自己 fork 過」的公開動作（authStore.user.id 可靠時）', async () => {
    // 這裡的 useAuthStore mock 固定回傳 { id: 1 }，模擬 authStore.user.id 可靠的情境
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid: 'my-public-unforked',
        name: '舊資料自建公開動作',
        part: null,
        creatorId: 1,
        isPublic: true,
        serverId: 30,
        parentId: null,
      },
      {
        clientUuid: 'other-public',
        name: '他人公開動作',
        part: null,
        creatorId: 2,
        isPublic: true,
        serverId: 31,
        parentId: null,
      },
    ])
    const selector = mountSelector()
    selector.visible.value = true
    await flushPromises()

    selector.state.queryParams.scope = 'mine'
    expect(selector.state.exerciseList.value.map((ex) => ex.name)).toEqual(['舊資料自建公開動作'])
    selector.unmount()
  })

  it('分頁直接切本地頁碼，不委派線上 changePage', async () => {
    const selector = mountSelector()
    selector.visible.value = true
    await flushPromises()

    selector.state.changePage(3)

    expect(selector.state.queryParams.page).toBe(3)
    expect(mocks.changePage).not.toHaveBeenCalled()
    selector.unmount()
  })

  it('刷新清單時依關鍵字是否為空分流 listOffline／searchOffline', async () => {
    const selector = mountSelector()
    selector.visible.value = true
    await flushPromises()
    expect(mocks.listOffline).toHaveBeenCalledTimes(1)

    // 直接改關鍵字（略過 debounce 邊界），透過 submitForm 附帶的 refreshLocal 驗證分流
    selector.state.queryParams.keyword = '臥推'
    mocks.createOffline.mockResolvedValue({ clientUuid: 'ex-new', name: '臥推' })
    await selector.state.submitForm({ name: '臥推', part: '胸' })

    expect(mocks.searchOffline).toHaveBeenCalledWith('臥推')
    expect(mocks.listOffline).toHaveBeenCalledTimes(1)
    selector.unmount()
  })

  it('建立自訂動作成功時呼叫 createOffline（本機儲存，未同步），關閉表單並跳成功訊息', async () => {
    mocks.createOffline.mockResolvedValue({ clientUuid: 'ex-new', name: '硬舉' })
    const selector = mountSelector()
    selector.visible.value = true
    await flushPromises()
    selector.state.showFormDialog.value = true

    const payload: CreateExerciseData = {
      name: '硬舉',
      part: '背',
      exercise_type: '槓鈴',
      description: '複合動作',
    }
    await selector.state.submitForm(payload, new File(['x'], 'a.png', { type: 'image/png' }))

    // 本機草稿沒有伺服器 id，不能附圖
    expect(selector.state.canAttachImageOnCreate.value).toBe(false)
    expect(mocks.uploadImage).not.toHaveBeenCalled()

    expect(mocks.createOffline).toHaveBeenCalledWith({
      name: '硬舉',
      part: '背',
      exerciseType: '槓鈴',
      description: '複合動作',
    })
    expect(mocks.submitForm).not.toHaveBeenCalled()
    expect(selector.state.showFormDialog.value).toBe(false)
    expect(selector.state.isFormSubmitting.value).toBe(false)
    expect(mocks.success).toHaveBeenCalledWith('動作已新增（本機儲存，未同步）')
    // 建立成功後應重新整理清單（第一次為開啟時，第二次為建立後）
    expect(mocks.listOffline).toHaveBeenCalledTimes(2)
    selector.unmount()
  })

  it('建立自訂動作失敗時不吞錯誤、不關表單、不跳成功訊息，並重置送出中狀態', async () => {
    mocks.createOffline.mockRejectedValue(new Error('IndexedDB 寫入失敗'))
    const selector = mountSelector()
    selector.visible.value = true
    await flushPromises()
    selector.state.showFormDialog.value = true

    await expect(selector.state.submitForm({ name: '硬舉', part: '背' })).rejects.toThrow(
      'IndexedDB 寫入失敗',
    )

    expect(selector.state.showFormDialog.value).toBe(true)
    expect(selector.state.isFormSubmitting.value).toBe(false)
    expect(mocks.success).not.toHaveBeenCalled()
    selector.unmount()
  })
})
