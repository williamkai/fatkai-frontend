import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BatchCreateDietLogData, MealType } from '../types'
import { createDietDashboard, createDietLogItem } from '../test/fixtures'
import DietLogView from './DietLogView.vue'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  createBatchLog: vi.fn(),
  deleteLog: vi.fn(),
  fetchDietData: vi.fn(),
  handleAddToBasket: vi.fn(),
  handleBatchSave: vi.fn(),
  handleClearKeyword: vi.fn(),
  handleKeywordChipSelect: vi.fn(),
  onKeywordInput: vi.fn(),
  openAddDialog: vi.fn(),
  openCreateDialog: vi.fn(),
  removeFromBasket: vi.fn(),
  submitFoodForm: vi.fn(),
  updateBasketServing: vi.fn(),
  updateLog: vi.fn(),
  canRecommend: { value: false },
  useDietLogManagerFlow: vi.fn(),
}))

vi.mock('../composables/useDietLog', () => ({
  useDietLog: () => ({
    createBatchLog: mocks.createBatchLog,
    dashboard: ref(createDietDashboard()),
    deleteLog: mocks.deleteLog,
    fetchDietData: mocks.fetchDietData,
    loading: ref(false),
    selectedDate: ref('2026-07-25'),
    updateLog: mocks.updateLog,
  }),
}))

vi.mock('../composables/useDietLogManagerFlow', () => ({
  useDietLogManagerFlow: (options: {
    createBatchLog: (data: BatchCreateDietLogData) => Promise<boolean>
    recordDate: { value: string }
    dashboard: { value: unknown }
    onSuccess: () => void | Promise<void>
  }) => mocks.useDietLogManagerFlow(options),
}))

vi.mock('../composables/useFoodRecommendationEntry', () => ({
  useFoodRecommendationEntry: () => ({
    canRecommend: computed(() => mocks.canRecommend.value),
  }),
}))

const SummaryStub = defineComponent({
  name: 'DietLogSummary',
  props: { modelValue: { type: String, required: true } },
  emits: {
    'update:modelValue': (value: string): boolean => value.length > 0,
  },
  setup(props, { emit }) {
    return () =>
      h(
        'button',
        {
          'data-test': 'summary',
          'data-value': props.modelValue,
          onClick: () => emit('update:modelValue', '2026-07-24'),
        },
        props.modelValue,
      )
  },
})

const MealGroupStub = defineComponent({
  name: 'DietLogMealGroup',
  props: {
    items: { type: Array, required: true },
    title: { type: String, required: true },
  },
  emits: {
    add: (): boolean => true,
    delete: (id: number): boolean => id > 0,
    update: (id: number, serving: number): boolean => id > 0 && serving > 0,
  },
  setup(props, { emit }) {
    const item = props.items[0] as ReturnType<typeof createDietLogItem> | undefined
    return () =>
      h('section', { 'data-test': 'meal-group', 'data-title': props.title }, [
        h('button', {
          'data-test': `add-${props.title}`,
          onClick: () => emit('add'),
        }),
        item
          ? h('button', {
              'data-test': 'update-item',
              onClick: () => emit('update', item.id, 2),
            })
          : null,
        item
          ? h('button', {
              'data-test': 'delete-item',
              onClick: () => emit('delete', item.id),
            })
          : null,
      ])
  },
})

const ManagerStub = defineComponent({
  name: 'DietLogManager',
  emits: {
    'add-to-basket': (): boolean => true,
    'batch-save': (): boolean => true,
    'change-page': (): boolean => true,
    'clear-keyword': (): boolean => true,
    'keyword-chip-select': (): boolean => true,
    'keyword-input': (value: string): boolean => value.length > 0,
    'open-create': (): boolean => true,
    'remove-from-basket': (): boolean => true,
    'submit-food': (): boolean => true,
    'update-basket-serving': (index: number, servingCount: number): boolean =>
      index >= 0 && servingCount > 0,
    'update:isBasketExpanded': (): boolean => true,
    'update:showFormDialog': (): boolean => true,
    'update:visible': (): boolean => true,
  },
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'manager-save', onClick: () => emit('batch-save') }),
        h('button', {
          'data-test': 'manager-keyword',
          onClick: () => emit('keyword-input', '雞胸'),
        }),
        h('button', {
          'data-test': 'manager-update-serving',
          onClick: () => emit('update-basket-serving', 0, 3),
        }),
      ])
  },
})

function managerState(): Record<string, unknown> {
  return {
    basket: ref([]),
    basketTotalCalories: ref(0),
    basketComparison: ref(null),
    changePage: mocks.changePage,
    dietSearchKeywords: ref(['雞胸']),
    foodList: ref([]),
    handleAddToBasket: mocks.handleAddToBasket,
    handleBatchSave: mocks.handleBatchSave,
    handleClearKeyword: mocks.handleClearKeyword,
    handleKeywordChipSelect: mocks.handleKeywordChipSelect,
    isBasketExpanded: ref(true),
    isBasketFull: ref(false),
    isFormSubmitting: ref(false),
    isLoading: ref(false),
    isManagerVisible: ref(false),
    isSubmitting: ref(false),
    onKeywordInput: mocks.onKeywordInput,
    openAddDialog: mocks.openAddDialog,
    openCreateDialog: mocks.openCreateDialog,
    queryParams: reactive({ keyword: '', page: 1, per_page: 12, scope: 'smart' }),
    removeFromBasket: mocks.removeFromBasket,
    showFormDialog: ref(false),
    canAttachFoodImage: computed(() => false),
    submitFoodForm: mocks.submitFoodForm,
    totalItems: ref(0),
    updateBasketServing: mocks.updateBasketServing,
  }
}

const DrawerStub = defineComponent({
  name: 'FoodRecommendationDrawer',
  props: {
    visible: { type: Boolean, required: true },
    mealType: { type: String, required: true },
    recordDate: { type: String, required: true },
  },
  setup: () => () => h('div'),
})

function mountView(): ReturnType<typeof mount> {
  return mount(DietLogView, {
    global: {
      stubs: {
        BaseLoading: true,
        BasePageHeader: true,
        DietLogChart: true,
        DietLogManager: ManagerStub,
        DietLogMealGroup: MealGroupStub,
        DietLogSummary: SummaryStub,
        FoodRecommendationDrawer: DrawerStub,
      },
    },
  })
}

describe('DietLogView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.canRecommend.value = false
    mocks.createBatchLog.mockResolvedValue(true)
    mocks.useDietLogManagerFlow.mockReturnValue(managerState())
  })

  it('固定呈現四餐且只將 Dashboard 紀錄放入對應餐別', () => {
    const wrapper = mountView()
    const groups = wrapper.findAll('[data-test="meal-group"]')

    expect(groups.map((group) => group.attributes('data-title'))).toEqual([
      '早餐',
      '午餐',
      '晚餐',
      '點心',
    ])
    expect(groups[0]?.find('[data-test="update-item"]').exists()).toBe(true)
    expect(groups[1]?.find('[data-test="update-item"]').exists()).toBe(false)
  })

  it('餐別新增、更新、刪除與 Manager 事件委派到對應 composable', async () => {
    const wrapper = mountView()

    await wrapper.get('[data-test="add-午餐"]').trigger('click')
    await wrapper.get('[data-test="update-item"]').trigger('click')
    await wrapper.get('[data-test="delete-item"]').trigger('click')
    await wrapper.get('[data-test="manager-save"]').trigger('click')
    await wrapper.get('[data-test="manager-keyword"]').trigger('click')
    await wrapper.get('[data-test="manager-update-serving"]').trigger('click')

    expect(mocks.openAddDialog).toHaveBeenCalledWith('lunch' satisfies MealType)
    expect(mocks.updateLog).toHaveBeenCalledWith(1, { serving_count: 2 })
    expect(mocks.deleteLog).toHaveBeenCalledWith(1)
    expect(mocks.handleBatchSave).toHaveBeenCalledTimes(1)
    expect(mocks.onKeywordInput).toHaveBeenCalledWith('雞胸')
    expect(mocks.updateBasketServing).toHaveBeenCalledWith(0, 3)
  })

  it('Manager flow 取得同一份日期、批次函式與成功刷新函式', () => {
    mountView()

    expect(mocks.useDietLogManagerFlow).toHaveBeenCalledWith({
      createBatchLog: mocks.createBatchLog,
      onSuccess: mocks.fetchDietData,
      dashboard: expect.anything(),
      recordDate: expect.objectContaining({ value: '2026-07-25' }),
    })
  })

  it('擁有食物推薦模組時各餐可開啟推薦抽屜並帶入該餐', async () => {
    mocks.canRecommend.value = true
    const wrapper = mountView()
    const drawer = wrapper.findComponent({ name: 'FoodRecommendationDrawer' })
    expect(drawer.props('visible')).toBe(false)

    await wrapper.findAllComponents(MealGroupStub)[1]!.vm.$emit('recommend')

    expect(drawer.props('visible')).toBe(true)
    expect(drawer.props('mealType')).toBe('lunch')
    expect(drawer.props('recordDate')).toBe('2026-07-25')
  })

  it('沒有食物推薦模組時不掛載推薦抽屜', () => {
    expect(mountView().findComponent({ name: 'FoodRecommendationDrawer' }).exists()).toBe(false)
  })
})
