import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFinanceCategory } from '../test/fixtures'
import FinanceCategoryView from './FinanceCategoryView.vue'

const mocks = vi.hoisted(() => ({
  createState: vi.fn(),
  handleDelete: vi.fn(),
  openCreate: vi.fn(),
  openEdit: vi.fn(),
}))

vi.mock('../composables/useFinanceCategoryPageFlow', () => ({
  useFinanceCategoryPageFlow: () => mocks.createState(),
}))

const SlotStub = defineComponent({
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

const CategoryRowStub = defineComponent({
  name: 'CategoryRow',
  props: { category: { type: Object, required: true }, allCategories: Array },
  emits: {
    edit: (item: object): boolean => Boolean(item),
    delete: (item: object): boolean => Boolean(item),
  },
  setup(props, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'edit-row', onClick: () => emit('edit', props.category) }),
        h('button', { 'data-test': 'delete-row', onClick: () => emit('delete', props.category) }),
      ])
  },
})

function setState(hasData: boolean): ReturnType<typeof createFinanceCategory> {
  const expense = createFinanceCategory({ id: 1 })
  const income = createFinanceCategory({ id: 2, category_type: 'income' })
  mocks.createState.mockReturnValue({
    activeTab: ref('expense'),
    editingItem: ref(null),
    expenseCategories: computed(() => (hasData ? [expense] : [])),
    handleDelete: mocks.handleDelete,
    handleSubmit: vi.fn(),
    incomeCategories: computed(() => (hasData ? [income] : [])),
    isLoading: ref(false),
    isSubmitting: ref(false),
    openCreate: mocks.openCreate,
    openEdit: mocks.openEdit,
    showDialog: ref(false),
    topLevelExpense: computed(() => (hasData ? [expense] : [])),
    topLevelIncome: computed(() => (hasData ? [income] : [])),
    totalCount: computed(() => (hasData ? 2 : 0)),
  })
  return expense
}

describe('FinanceCategoryView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('空狀態與 FAB 開啟新增分類', async () => {
    setState(false)
    const wrapper = mount(FinanceCategoryView, {
      global: {
        stubs: {
          BaseEmptyState: defineComponent({
            emits: { action: (): boolean => true },
            setup(_, { emit }) {
              return () => h('button', { 'data-test': 'empty', onClick: () => emit('action') })
            },
          }),
          BaseLoading: true,
          CategoryFormDialog: true,
          ElIcon: true,
        },
      },
    })

    await wrapper.get('[data-test="empty"]').trigger('click')
    await wrapper.get('button[aria-label="新增分類"]').trigger('click')
    expect(mocks.openCreate).toHaveBeenCalledTimes(2)
  })

  it('渲染兩類頂層分類並轉送 row 操作', async () => {
    const expense = setState(true)
    const wrapper = mount(FinanceCategoryView, {
      global: {
        stubs: {
          BaseEmptyState: true,
          BaseLoading: true,
          CategoryFormDialog: true,
          CategoryRow: CategoryRowStub,
          ElIcon: true,
          ElTabPane: SlotStub,
          ElTabs: SlotStub,
        },
      },
    })

    expect(wrapper.text()).not.toContain('尚無支出分類')
    expect(wrapper.findAll('[data-test="edit-row"]')).toHaveLength(2)
    await wrapper.findAll('[data-test="edit-row"]')[0]?.trigger('click')
    await wrapper.findAll('[data-test="delete-row"]')[0]?.trigger('click')
    expect(mocks.openEdit).toHaveBeenCalledWith(expense)
    expect(mocks.handleDelete).toHaveBeenCalledWith(expense)
  })
})
