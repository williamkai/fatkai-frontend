import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createBudgetSummary, createFinanceBudget, createFinanceCategory } from '../test/fixtures'
import FinanceBudgetView from './FinanceBudgetView.vue'

const mocks = vi.hoisted(() => ({
  createState: vi.fn(),
  handleDelete: vi.fn(),
  handleSubmit: vi.fn(),
  handleValidationError: vi.fn(),
  openCreate: vi.fn(),
  openEdit: vi.fn(),
}))

vi.mock('../composables/useFinanceBudgetPageFlow', () => ({
  useFinanceBudgetPageFlow: () => mocks.createState(),
}))

const BaseEmptyStateStub = defineComponent({
  name: 'BaseEmptyState',
  emits: { action: (): boolean => true },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'empty-action', onClick: () => emit('action') })
  },
})

const BudgetCardStub = defineComponent({
  name: 'BudgetCard',
  props: {
    summary: Object,
    budget: Object,
  },
  emits: {
    edit: (id: number): boolean => id > 0,
    delete: (id: number): boolean => id > 0,
  },
  setup(props, { emit }) {
    const id =
      (props.summary as ReturnType<typeof createBudgetSummary> | undefined)?.budget.id ??
      (props.budget as ReturnType<typeof createFinanceBudget> | undefined)?.id ??
      0
    return () =>
      h('div', [
        h('button', { 'data-test': `edit-${id}`, onClick: () => emit('edit', id) }),
        h('button', { 'data-test': `delete-${id}`, onClick: () => emit('delete', id) }),
      ])
  },
})

const BudgetFormDialogStub = defineComponent({
  name: 'BudgetFormDialog',
  emits: {
    'validation-error': (message: string): boolean => message.length > 0,
  },
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-test': 'trigger-validation-error',
        onClick: () => emit('validation-error', '每個分類預算項目都必須填入有效的正數金額'),
      })
  },
})

function setState(hasData: boolean): void {
  const active = createBudgetSummary()
  const inactive = createFinanceBudget({ id: 6, is_active: false })
  mocks.createState.mockReturnValue({
    activeSummaries: computed(() => (hasData ? [active] : [])),
    editingItem: ref(null),
    expenseCategories: computed(() => [createFinanceCategory()]),
    handleDelete: mocks.handleDelete,
    handleSubmit: mocks.handleSubmit,
    handleValidationError: mocks.handleValidationError,
    inactiveBudgets: computed(() => (hasData ? [inactive] : [])),
    isSubmitting: ref(false),
    list: ref(hasData ? [active.budget, inactive] : []),
    openCreate: mocks.openCreate,
    openEdit: mocks.openEdit,
    showDialog: ref(false),
    totalBudgetLoading: computed(() => false),
  })
}

describe('FinanceBudgetView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('空狀態與具名稱 FAB 都能開啟建立流程', async () => {
    setState(false)
    const wrapper = mount(FinanceBudgetView, {
      global: {
        stubs: {
          BaseEmptyState: BaseEmptyStateStub,
          BaseLoading: true,
          BudgetFormDialog: true,
          ElIcon: true,
        },
      },
    })

    await wrapper.get('[data-test="empty-action"]').trigger('click')
    await wrapper.get('button[aria-label="新增預算"]').trigger('click')
    expect(mocks.openCreate).toHaveBeenCalledTimes(2)
  })

  it('分別渲染 active summary 與 inactive budget 並轉送操作', async () => {
    setState(true)
    const wrapper = mount(FinanceBudgetView, {
      global: {
        stubs: {
          BaseEmptyState: BaseEmptyStateStub,
          BaseLoading: true,
          BudgetCard: BudgetCardStub,
          BudgetFormDialog: true,
          ElIcon: true,
        },
      },
    })

    expect(wrapper.text()).toContain('啟用中（1）')
    expect(wrapper.text()).toContain('未啟用（1）')
    await wrapper.get('[data-test="edit-5"]').trigger('click')
    await wrapper.get('[data-test="delete-6"]').trigger('click')
    expect(mocks.openEdit).toHaveBeenCalledWith(5)
    expect(mocks.handleDelete).toHaveBeenCalledWith(6)
  })

  it('BudgetFormDialog 的驗證失敗事件轉送給 composable 處理', async () => {
    setState(false)
    const wrapper = mount(FinanceBudgetView, {
      global: {
        stubs: {
          BaseEmptyState: BaseEmptyStateStub,
          BaseLoading: true,
          BudgetFormDialog: BudgetFormDialogStub,
          ElIcon: true,
        },
      },
    })

    await wrapper.get('[data-test="trigger-validation-error"]').trigger('click')

    expect(mocks.handleValidationError).toHaveBeenCalledWith(
      '每個分類預算項目都必須填入有效的正數金額',
    )
  })
})
