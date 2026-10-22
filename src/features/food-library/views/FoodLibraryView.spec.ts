import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseFoodLibraryPageReturn } from '../composables/useFoodLibraryPage'
import { createFood } from '../test/fixtures'
import FoodLibraryView from './FoodLibraryView.vue'

const mocks = vi.hoisted(() => ({
  useFoodLibraryPage: vi.fn(),
}))

vi.mock('../composables/useFoodLibraryPage', () => ({
  useFoodLibraryPage: mocks.useFoodLibraryPage,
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

function createFoodListState(): UseFoodLibraryPageReturn {
  return {
    clearList: vi.fn(),
    isLoading: ref(false),
    loadError: ref(false),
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
    dietSearchKeywords: computed(() => []),
    handleDelete: vi.fn(async () => undefined),
    showFormDialog: ref(false),
    editingFood: ref(null),
    isFormSubmitting: ref(false),
    openCreate: vi.fn(),
    openEdit: vi.fn(),
    submitForm: vi.fn(async () => undefined),
    isLocallyDeletable: vi.fn(() => false),
    localDeleteVisibility: vi.fn(() => undefined),
    isOnline: ref(true),
    isPwaStandalone: ref(true),
    isSyncing: ref(false),
    shouldReadLocalMirror: computed(() => false),
    syncNow: vi.fn(async () => undefined),
    canUploadImage: vi.fn(() => false),
    canAttachImageOnCreate: computed(() => false),
    isUploadingImage: ref(false),
    uploadingFoodId: ref(null),
    handleUploadImage: vi.fn(async () => undefined),
    vendors: ref([]),
    categories: ref([]),
    channelOptions: ref([]),
    allergenOptions: ref([]),
    allergenLabels: computed(() => ({})),
    syncProgress: ref(null),
  }
}

function mountView(state: UseFoodLibraryPageReturn) {
  mocks.useFoodLibraryPage.mockReturnValue(state)
  return mount(FoodLibraryView, {
    global: {
      stubs: {
        BaseEmptyState: BaseEmptyStateStub,
        BaseLoading: true,
        BasePageHeader: true,
        BasePagination: true,
        ElIcon: true,
        FoodCard: FoodCardStub,
        FoodFormDialog: true,
        FoodListItem: FoodListItemStub,
        FoodListToolbar: true,
        IEpRefresh: true,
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

  it('本機優先瀏覽時顯示提示 banner，連線時不顯示', () => {
    const offlineState = createFoodListState()
    offlineState.shouldReadLocalMirror = computed(() => true)
    const offlineWrapper = mountView(offlineState)
    expect(offlineWrapper.text()).toContain('本機優先瀏覽中')

    const onlineState = createFoodListState()
    const onlineWrapper = mountView(onlineState)
    expect(onlineWrapper.text()).not.toContain('本機優先瀏覽中')
  })

  it('點擊同步按鈕會呼叫 syncNow；離線時按鈕停用', async () => {
    const state = createFoodListState()
    const wrapper = mountView(state)

    const syncButton = wrapper.get('button[aria-label="同步食物庫資料"]')
    expect(syncButton.attributes('disabled')).toBeUndefined()
    await syncButton.trigger('click')
    expect(state.syncNow).toHaveBeenCalledTimes(1)

    state.isOnline.value = false
    await wrapper.vm.$nextTick()
    expect(wrapper.get('button[aria-label="同步食物庫資料"]').attributes('disabled')).toBeDefined()
  })

  it('非 PWA standalone（一般瀏覽器分頁）時不顯示同步按鈕，避免寫入本地 Dexie', () => {
    const state = createFoodListState()
    state.isPwaStandalone.value = false
    const wrapper = mountView(state)

    expect(wrapper.find('button[aria-label="同步食物庫資料"]').exists()).toBe(false)
  })
})
