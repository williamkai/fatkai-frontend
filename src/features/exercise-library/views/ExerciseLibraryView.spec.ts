import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseExerciseListReturn } from '../composables/useExerciseList'
import { createExercise } from '../test/fixtures'
import ExerciseLibraryView from './ExerciseLibraryView.vue'

const mocks = vi.hoisted(() => ({
  useExerciseList: vi.fn(),
}))

vi.mock('../composables/useExerciseList', () => ({
  useExerciseList: mocks.useExerciseList,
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
  emits: ['sortChange', 'update:viewMode'],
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

function createExerciseListState(): UseExerciseListReturn {
  return {
    isLoading: ref(false),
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
    handleSortChange: vi.fn(),
    changePage: vi.fn(),
    createExercise: vi.fn(async (): Promise<boolean> => true),
    updateExercise: vi.fn(async (): Promise<boolean> => true),
    handleDelete: vi.fn(async (): Promise<void> => undefined),
    showFormDialog: ref(false),
    editingItem: ref(null),
    isFormSubmitting: ref(false),
    openCreate: vi.fn(),
    openEdit: vi.fn(),
    submitForm: vi.fn(async (): Promise<void> => undefined),
  }
}

function mountView(state: UseExerciseListReturn) {
  mocks.useExerciseList.mockReturnValue(state)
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
      },
    },
  })
}

describe('ExerciseLibraryView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('以 auto fetch 模式建立列表，空狀態與 FAB 都可新增且 FAB 有名稱', async () => {
    const state = createExerciseListState()
    const wrapper = mountView(state)

    expect(mocks.useExerciseList).toHaveBeenCalledWith({ fetchListOnMount: true })
    await wrapper.get('[data-test="empty-action"]').trigger('click')
    await wrapper.get('button[aria-label="新增動作"]').trigger('click')

    expect(state.openCreate).toHaveBeenCalledTimes(2)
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

  it('分頁 change 與 Dialog submit 分別委派 fetch 與 submitForm', async () => {
    const state = createExerciseListState()
    state.exerciseList.value = [createExercise()]
    const wrapper = mountView(state)

    await wrapper.get('[data-test="page-change"]').trigger('click')
    wrapper.findComponent({ name: 'ExerciseFormDialog' }).vm.$emit('submit', createExercise())

    expect(state.fetchExercises).toHaveBeenCalledTimes(1)
    expect(state.submitForm).toHaveBeenCalledTimes(1)
  })
})
