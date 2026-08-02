import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ExerciseQueryParams } from '@/features/exercise-library/types'
import { createExerciseItem } from '../test/fixtures'
import ExerciseSelectorDrawer from './ExerciseSelectorDrawer.vue'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  fetchExercises: vi.fn(),
  flush: vi.fn(),
  handleSearch: vi.fn(),
  openCreate: vi.fn(),
  schedule: vi.fn(),
  submitForm: vi.fn(),
  useExerciseList: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解
  shouldUseLocalMirror: { value: false },
  searchOffline: vi.fn(),
  listOffline: vi.fn(),
  createOffline: vi.fn(),
}))

vi.mock('@/features/exercise-library/composables/useExerciseList', () => ({
  useExerciseList: () => mocks.useExerciseList(),
}))

vi.mock('@/core/offline/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({ shouldReadLocalMirror: mocks.shouldUseLocalMirror }),
}))

vi.mock('@/features/exercise-library/composables/useExerciseCatalogSync', () => ({
  useExerciseCatalogSync: () => ({
    searchOffline: mocks.searchOffline,
    listOffline: mocks.listOffline,
    createOffline: mocks.createOffline,
  }),
}))

vi.mock('@/composables/useDebouncedCallback', () => ({
  useDebouncedCallback: () => ({
    cancel: vi.fn(),
    flush: mocks.flush,
    schedule: mocks.schedule,
  }),
}))

const DrawerStub = defineComponent({
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

const ToolbarStub = defineComponent({
  name: 'BaseListToolbar',
  emits: {
    search: (): boolean => true,
    'update:keyword': (value: string): boolean => typeof value === 'string',
  },
  setup(_, { emit, slots }) {
    return () =>
      h('div', [
        h('button', {
          'data-test': 'keyword',
          onClick: () => emit('update:keyword', '臥推'),
        }),
        h('button', { 'data-test': 'search', onClick: () => emit('search') }),
        slots['search-append']?.(),
        slots.actions?.(),
      ])
  },
})

const ListItemStub = defineComponent({
  name: 'BaseListItem',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h('div', { ...attrs }, [slots.prefix?.(), slots.default?.(), slots.suffix?.()])
  },
})

const PaginationStub = defineComponent({
  emits: { currentChange: (page: number): boolean => page > 0 },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'page', onClick: () => emit('currentChange', 2) })
  },
})

const FormDialogStub = defineComponent({
  name: 'ExerciseFormDialog',
  emits: { submit: (payload: object): boolean => Boolean(payload) },
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-test': 'submit-form',
        onClick: () => emit('submit', { name: '硬舉', part: '背' }),
      })
  },
})

interface ExerciseState {
  exerciseList: ReturnType<typeof ref<ReturnType<typeof createExerciseItem>[]>>
  isLoading: ReturnType<typeof ref<boolean>>
  queryParams: ExerciseQueryParams
  totalItems: ReturnType<typeof ref<number>>
}

function createState(
  options: { empty?: boolean; loading?: boolean } = {},
): ExerciseState & Record<string, unknown> {
  return {
    changePage: mocks.changePage,
    exerciseList: ref(options.empty ? [] : [createExerciseItem()]),
    fetchExercises: mocks.fetchExercises,
    handleSearch: mocks.handleSearch,
    isFormSubmitting: ref(false),
    isLoading: ref(options.loading ?? false),
    openCreate: mocks.openCreate,
    queryParams: reactive({
      keyword: '舊搜尋',
      order: 'desc',
      page: 3,
      per_page: 12,
      scope: 'all',
      sort_by: 'updated_at',
    }),
    showFormDialog: ref(false),
    submitForm: mocks.submitForm,
    totalItems: ref(options.empty ? 0 : 20),
  }
}

function mountDrawer(visible = false): ReturnType<typeof mount> {
  return mount(ExerciseSelectorDrawer, {
    props: { visible },
    global: {
      stubs: {
        BaseListItem: ListItemStub,
        BaseListToolbar: ToolbarStub,
        ElDrawer: DrawerStub,
        ElIcon: true,
        ElPagination: PaginationStub,
        ExerciseFormDialog: FormDialogStub,
        'i-ep-close': true,
        'i-ep-plus': true,
      },
    },
  })
}

describe('ExerciseSelectorDrawer', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mocks.shouldUseLocalMirror.value = false
    mocks.fetchExercises.mockResolvedValue(undefined)
    mocks.handleSearch.mockResolvedValue(undefined)
    mocks.submitForm.mockResolvedValue(undefined)
    mocks.searchOffline.mockResolvedValue([])
    mocks.listOffline.mockResolvedValue([])
    mocks.useExerciseList.mockReturnValue(createState())
  })

  it('開啟時重設搜尋、頁碼與 scope 並載入一次', async () => {
    const state = createState()
    mocks.useExerciseList.mockReturnValue(state)
    const wrapper = mountDrawer()

    await wrapper.setProps({ visible: true })
    expect(state.queryParams).toMatchObject({ keyword: '', page: 1, scope: 'smart' })
    expect(mocks.fetchExercises).toHaveBeenCalledTimes(1)
  })

  it('搜尋、scope 與部位 chip 使用 debounce/flush，分頁原樣委派', async () => {
    const state = createState()
    mocks.useExerciseList.mockReturnValue(state)
    const wrapper = mountDrawer(true)

    await wrapper.get('[data-test="keyword"]').trigger('click')
    expect(state.queryParams.keyword).toBe('臥推')
    expect(mocks.schedule).toHaveBeenCalledTimes(1)
    await wrapper.get('[data-test="search"]').trigger('click')
    await wrapper.get('button[aria-label^="切換動作範圍"]').trigger('click')
    const leg = wrapper.findAll('button').find((button) => button.text() === '腿')
    await leg?.trigger('click')
    await wrapper.get('[data-test="page"]').trigger('click')

    expect(state.queryParams.scope).toBe('smart')
    expect(state.queryParams.keyword).toBe('腿')
    expect(mocks.flush).toHaveBeenCalledTimes(3)
    expect(mocks.changePage).toHaveBeenCalledWith(2)
  })

  it('動作項目支援滑鼠與鍵盤選取，關閉按鈕更新 v-model', async () => {
    const wrapper = mountDrawer(true)
    const item = wrapper.get('[aria-label="加入動作 深蹲"]')

    await item.trigger('keydown.enter')
    await item.trigger('keydown.space')
    expect(wrapper.emitted('select')).toHaveLength(2)
    expect(wrapper.emitted('select')?.[0]?.[0]).toMatchObject({ id: 10 })

    await wrapper.get('button[aria-label="關閉動作選擇"]').trigger('click')
    expect(wrapper.emitted('update:visible')?.[0]).toEqual([false])
  })

  it('動作有自己上傳的圖片時優先顯示，不用部位通用圖示', async () => {
    const state = createState()
    state.exerciseList.value = [createExerciseItem({ image_url: '/media/exercise/squat.png' })]
    mocks.useExerciseList.mockReturnValue(state)
    const wrapper = mountDrawer(true)

    const img = wrapper.get('[aria-label="加入動作 深蹲"] img')
    expect(img.attributes('src')).toContain('/media/exercise/squat.png')
  })

  it('空結果可開啟建立表單，表單 submit 委派 composable', async () => {
    mocks.useExerciseList.mockReturnValue(createState({ empty: true }))
    const wrapper = mountDrawer(true)
    const create = wrapper.findAll('button').find((button) => button.text().includes('建立新動作'))

    await create?.trigger('click')
    await wrapper.get('[data-test="submit-form"]').trigger('click')
    expect(mocks.openCreate).toHaveBeenCalledTimes(1)
    expect(mocks.submitForm).toHaveBeenCalledWith({ name: '硬舉', part: '背' })
  })

  it('loading 狀態不顯示空結果', () => {
    mocks.useExerciseList.mockReturnValue(createState({ empty: true, loading: true }))
    const wrapper = mountDrawer(true)
    expect(wrapper.text()).toContain('正在搜尋動作庫...')
    expect(wrapper.text()).not.toContain('找不到相關動作')
  })
})

describe('ExerciseSelectorDrawer（shouldUseLocalMirror = true：本機優先分流）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mocks.shouldUseLocalMirror.value = true
    mocks.fetchExercises.mockResolvedValue(undefined)
    mocks.handleSearch.mockResolvedValue(undefined)
    mocks.submitForm.mockResolvedValue(undefined)
    mocks.searchOffline.mockResolvedValue([])
    mocks.listOffline.mockResolvedValue([])
    mocks.useExerciseList.mockReturnValue(createState({ empty: true }))
  })

  it('開啟時查本地目錄快取（listOffline），不呼叫線上 fetchExercises', async () => {
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid: 'ex-1',
        serverId: 20,
        name: '臥推',
        part: '胸',
        exerciseType: '槓鈴',
        description: null,
        isPublic: true,
        creatorId: null,
        parentId: null,
        imageUrl: null,
        syncStatus: 'synced',
      },
    ])
    const wrapper = mountDrawer()

    await wrapper.setProps({ visible: true })
    await flushPromises()

    expect(mocks.listOffline).toHaveBeenCalledTimes(1)
    expect(mocks.fetchExercises).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('臥推')
  })

  it('建立自訂動作時改呼叫 createOffline（本機儲存，未同步），不打線上 API', async () => {
    mocks.createOffline.mockResolvedValue({
      clientUuid: 'ex-new',
      serverId: null,
      name: '硬舉',
      part: '背',
      exerciseType: null,
      description: null,
      isPublic: true,
      creatorId: null,
      parentId: null,
      imageUrl: null,
      syncStatus: 'pending_create',
    })
    const wrapper = mountDrawer(true)
    await flushPromises()
    const create = wrapper.findAll('button').find((button) => button.text().includes('建立新動作'))

    await create?.trigger('click')
    await wrapper.get('[data-test="submit-form"]').trigger('click')
    await flushPromises()

    expect(mocks.createOffline).toHaveBeenCalledWith(
      expect.objectContaining({ name: '硬舉', part: '背' }),
    )
    expect(mocks.submitForm).not.toHaveBeenCalled()
  })
})
