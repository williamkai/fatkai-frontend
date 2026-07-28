import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseFoodListReturn } from '../composables/useFoodList'
import { createFood } from '../test/fixtures'
import FoodLibraryView from './FoodLibraryView.vue'

const mocks = vi.hoisted(() => ({
  useFoodList: vi.fn(),
}))

vi.mock('../composables/useFoodList', () => ({
  useFoodList: mocks.useFoodList,
}))

const BaseEmptyStateStub = defineComponent({
  name: 'BaseEmptyState',
  emits: ['action'],
  setup(_, { emit }) {
    return () =>
      h('button', { 'data-test': 'empty-action', onClick: () => emit('action') }, 'empty')
  },
})

const FoodCardStub = defineComponent({
  name: 'FoodCard',
  props: { food: { type: Object, required: true } },
  emits: ['delete', 'edit'],
  setup() {
    return () => h('div', { 'data-test': 'food-card' })
  },
})

const FoodListItemStub = defineComponent({
  name: 'FoodListItem',
  props: { food: { type: Object, required: true } },
  emits: ['delete', 'edit'],
  setup() {
    return () => h('div', { 'data-test': 'food-list-item' })
  },
})

function createFoodListState(): UseFoodListReturn {
  return {
    isLoading: ref(false),
    foodList: ref([]),
    totalItems: ref(0),
    queryParams: {
      page: 1,
      per_page: 12,
      keyword: '',
      scope: 'smart',
      sort_by: 'updated_at',
      order: 'desc',
    },
    fetchFoods: vi.fn(async () => undefined),
    handleSearch: vi.fn(),
    changePage: vi.fn(),
    createFood: vi.fn(async () => true),
    updateFood: vi.fn(async () => true),
    handleDelete: vi.fn(async () => undefined),
    showFormDialog: ref(false),
    editingFood: ref(null),
    isFormSubmitting: ref(false),
    openCreate: vi.fn(),
    openEdit: vi.fn(),
    submitForm: vi.fn(async () => undefined),
  }
}

function mountView(state: UseFoodListReturn) {
  mocks.useFoodList.mockReturnValue(state)
  return mount(FoodLibraryView, {
    global: {
      stubs: {
        BaseEmptyState: BaseEmptyStateStub,
        BaseLoading: true,
        BasePageHeader: true,
        BasePagination: true,
        FoodCard: FoodCardStub,
        FoodFormDialog: true,
        FoodListItem: FoodListItemStub,
        FoodListToolbar: true,
      },
    },
  })
}

describe('FoodLibraryView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('沒有資料且未載入時顯示空狀態，並將新增操作交給 composable', async () => {
    const state = createFoodListState()
    const wrapper = mountView(state)

    await wrapper.get('[data-test="empty-action"]').trigger('click')

    expect(state.openCreate).toHaveBeenCalledTimes(1)
    expect(wrapper.findAll('[data-test="food-card"]')).toHaveLength(0)
  })

  it('grid 模式將每筆食物交給卡片，並轉交編輯與刪除事件', () => {
    const food = createFood({ id: 9 })
    const state = createFoodListState()
    state.foodList.value = [food]
    state.totalItems.value = 1
    const wrapper = mountView(state)
    const card = wrapper.findComponent(FoodCardStub)

    card.vm.$emit('edit', food)
    card.vm.$emit('delete', food.id)

    expect(wrapper.findAllComponents(FoodCardStub)).toHaveLength(1)
    expect(card.props('food')).toEqual(food)
    expect(state.openEdit).toHaveBeenCalledWith(food)
    expect(state.handleDelete).toHaveBeenCalledWith(9)
  })
})
