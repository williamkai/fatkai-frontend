import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseExerciseLibraryPageReturn } from '../composables/useExerciseLibraryPage'
import { createExercise } from '../test/fixtures'
import ExerciseLibraryView from './ExerciseLibraryView.vue'

const mocks = vi.hoisted(() => ({
  useExerciseLibraryPage: vi.fn(),
}))

vi.mock('../composables/useExerciseLibraryPage', () => ({
  useExerciseLibraryPage: mocks.useExerciseLibraryPage,
}))

const BaseEmptyStateStub = defineComponent({
  name: 'BaseEmptyState',
  emits: ['action'],
  setup(_, { emit }) {
    return () =>
      h('button', { 'data-test': 'empty-action', onClick: () => emit('action') }, 'empty')
  },
})

const ExerciseCardStub = defineComponent({
  name: 'ExerciseCard',
  props: {
    exercise: { type: Object, required: true },
  },
  emits: ['delete', 'edit'],
  setup() {
    return () => h('div', { 'data-test': 'exercise-card' })
  },
})

const ExerciseListItemStub = defineComponent({
  name: 'ExerciseListItem',
  props: {
    exercise: { type: Object, required: true },
  },
  emits: ['delete', 'edit'],
  setup() {
    return () => h('div', { 'data-test': 'exercise-list-item' })
  },
})

const ExerciseListToolbarStub = defineComponent({
  name: 'ExerciseListToolbar',
  emits: ['search', 'update:viewMode'],
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-test': 'switch-list',
        onClick: () => emit('update:viewMode', 'list'),
      })
  },
})

const BasePaginationStub = defineComponent({
  name: 'BasePagination',
  emits: ['change', 'update:currentPage'],
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-test': 'page-change',
        onClick: () => emit('change', 2),
      })
  },
})

function createExerciseListState(): UseExerciseLibraryPageReturn {
  return {
    clearList: vi.fn(),
    isLoading: ref(false),
    loadError: ref(false),
    exerciseList: ref([]),
    totalItems: ref(0),
    queryParams: {
      page: 1,
      per_page: 12,
      keyword: '',
      scope: 'smart',
      sort_by: 'updated_at',
      order: 'desc',
    },
    fetchExercises: vi.fn(async (): Promise<void> => undefined),
    handleSearch: vi.fn(),
    changePage: vi.fn(),
    handleDelete: vi.fn(async (): Promise<void> => undefined),
    showFormDialog: ref(false),
    editingItem: ref(null),
    isFormSubmitting: ref(false),
    openCreate: vi.fn(),
    openEdit: vi.fn(),
    submitForm: vi.fn(async (): Promise<void> => undefined),
    isLocallyDeletable: vi.fn(() => false),
    localDeleteVisibility: vi.fn(() => undefined),
    isOnline: ref(true),
    isPwaStandalone: ref(true),
    isSyncing: ref(false),
    shouldReadLocalMirror: computed(() => false),
    syncNow: vi.fn(async (): Promise<void> => undefined),
    canUploadImage: vi.fn(() => false),
    canAttachImageOnCreate: computed(() => false),
    isUploadingImage: ref(false),
    uploadingExerciseId: ref(null),
    handleUploadImage: vi.fn(async (): Promise<void> => undefined),
  }
}

function mountView(state: UseExerciseLibraryPageReturn) {
  mocks.useExerciseLibraryPage.mockReturnValue(state)
  return mount(ExerciseLibraryView, {
    global: {
      stubs: {
        BaseEmptyState: BaseEmptyStateStub,
        BaseLoading: true,
        BasePageHeader: true,
        BasePagination: BasePaginationStub,
        ElIcon: true,
        ExerciseCard: ExerciseCardStub,
        ExerciseFormDialog: true,
        ExerciseListItem: ExerciseListItemStub,
        ExerciseListToolbar: ExerciseListToolbarStub,
        IEpPlus: true,
        IEpRefresh: true,
      },
    },
  })
}

describe('ExerciseLibraryView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('空狀態與 FAB 都可新增且 FAB 有名稱', async () => {
    const state = createExerciseListState()
    const wrapper = mountView(state)

    expect(mocks.useExerciseLibraryPage).toHaveBeenCalledTimes(1)
    await wrapper.get('[data-test="empty-action"]').trigger('click')
    await wrapper.get('button[aria-label="新增動作"]').trigger('click')

    expect(state.openCreate).toHaveBeenCalledTimes(2)
  })

  it('本機優先瀏覽時顯示提示 banner，連線時不顯示', () => {
    const offlineState = createExerciseListState()
    offlineState.shouldReadLocalMirror = computed(() => true)
    const offlineWrapper = mountView(offlineState)
    expect(offlineWrapper.text()).toContain('本機優先瀏覽中')

    const onlineState = createExerciseListState()
    const onlineWrapper = mountView(onlineState)
    expect(onlineWrapper.text()).not.toContain('本機優先瀏覽中')
  })

  it('點擊同步按鈕會呼叫 syncNow；離線時按鈕停用', async () => {
    const state = createExerciseListState()
    const wrapper = mountView(state)

    const syncButton = wrapper.get('button[aria-label="同步動作庫資料"]')
    expect(syncButton.attributes('disabled')).toBeUndefined()
    await syncButton.trigger('click')
    expect(state.syncNow).toHaveBeenCalledTimes(1)

    state.isOnline.value = false
    await wrapper.vm.$nextTick()
    expect(wrapper.get('button[aria-label="同步動作庫資料"]').attributes('disabled')).toBeDefined()
  })

  it('非 PWA standalone（一般瀏覽器分頁）時不顯示同步按鈕，避免寫入本地 Dexie', () => {
    const state = createExerciseListState()
    state.isPwaStandalone.value = false
    const wrapper = mountView(state)

    expect(wrapper.find('button[aria-label="同步動作庫資料"]').exists()).toBe(false)
  })

  it('grid 卡片轉交 edit／delete，切換 list 後改用列表元件', async () => {
    const exercise = createExercise({ id: 9 })
    const state = createExerciseListState()
    state.exerciseList.value = [exercise]
    state.totalItems.value = 1
    const wrapper = mountView(state)
    const card = wrapper.findComponent(ExerciseCardStub)

    card.vm.$emit('edit', exercise)
    card.vm.$emit('delete', exercise.id)
    expect(state.openEdit).toHaveBeenCalledWith(exercise)
    expect(state.handleDelete).toHaveBeenCalledWith(9)

    await wrapper.get('[data-test="switch-list"]').trigger('click')
    expect(wrapper.findComponent(ExerciseCardStub).exists()).toBe(false)
    expect(wrapper.findComponent(ExerciseListItemStub).props('exercise')).toEqual(exercise)
  })

  it('分頁 change 與 Dialog submit 分別委派 changePage 與 submitForm', async () => {
    const state = createExerciseListState()
    state.exerciseList.value = [createExercise()]
    const wrapper = mountView(state)

    await wrapper.get('[data-test="page-change"]').trigger('click')
    wrapper.findComponent({ name: 'ExerciseFormDialog' }).vm.$emit('submit', createExercise())

    expect(state.changePage).toHaveBeenCalledWith(2)
    expect(state.fetchExercises).not.toHaveBeenCalled()
    expect(state.submitForm).toHaveBeenCalledTimes(1)
  })
})
