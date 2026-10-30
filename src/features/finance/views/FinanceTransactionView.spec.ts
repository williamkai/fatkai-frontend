import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ElButtonStub, ElOptionStub } from '../test/componentStubs'
import {
  createFinanceAccount,
  createFinanceCategory,
  createFinanceTransaction,
} from '../test/fixtures'
import BaseDateRangePicker from '@/components/Base/BaseDateRangePicker.vue'
import FinanceTransactionView from './FinanceTransactionView.vue'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  createState: vi.fn(),
  handleDateChange: vi.fn(),
  handleDelete: vi.fn(),
  retrySync: vi.fn(),
  handleSearch: vi.fn(),
  openCreate: vi.fn(),
  openEdit: vi.fn(),
  resetFilters: vi.fn(),
}))

vi.mock('../composables/useFinanceTransactionPageFlow', () => ({
  useFinanceTransactionPageFlow: () => mocks.createState(),
}))

const BaseEmptyStateStub = defineComponent({
  name: 'BaseEmptyState',
  emits: { action: (): boolean => true },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'empty-action', onClick: () => emit('action') })
  },
})

const ElSelectViewStub = defineComponent({
  name: 'ElSelect',
  inheritAttrs: false,
  props: { modelValue: { required: false } },
  emits: {
    change: (): boolean => true,
    'update:modelValue': (value: unknown): boolean => value !== Symbol.for('invalid'),
  },
  setup(props, { attrs, emit, slots }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          'data-test': 'select',
          'data-value': String(props.modelValue ?? ''),
          onClick: () => emit('change'),
        },
        slots.default?.(),
      )
  },
})

const ElDatePickerStub = defineComponent({
  name: 'ElDatePicker',
  inheritAttrs: false,
  props: { modelValue: { required: false } },
  emits: {
    'update:modelValue': (value: string): boolean => value.length > 0,
  },
  setup(props, { attrs, emit }) {
    return () =>
      h('button', {
        ...attrs,
        'data-test': 'date-picker',
        'data-value': String(props.modelValue ?? ''),
        onClick: () => emit('update:modelValue', '2026-07-01'),
      })
  },
})

const TransactionListItemStub = defineComponent({
  name: 'TransactionListItem',
  props: { transaction: { type: Object, required: true } },
  emits: {
    delete: (id: number): boolean => id > 0,
    edit: (item: object): boolean => Boolean(item),
    'retry-sync': (clientUuid: string): boolean => Boolean(clientUuid),
  },
  setup(props, { emit }) {
    const transaction = props.transaction as ReturnType<typeof createFinanceTransaction>
    return () =>
      h('article', [
        transaction.merchant,
        h('button', { 'data-test': 'edit-transaction', onClick: () => emit('edit', transaction) }),
        h('button', {
          'data-test': 'retry-transaction',
          onClick: () => emit('retry-sync', transaction.client_uuid),
        }),
        h('button', {
          'data-test': 'delete-transaction',
          onClick: () => emit('delete', transaction.id),
        }),
      ])
  },
})

const BasePaginationStub = defineComponent({
  name: 'BasePagination',
  emits: {
    change: (page: number): boolean => page > 0,
    'update:currentPage': (page: number): boolean => page > 0,
  },
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-test': 'pagination',
        onClick: () => {
          emit('update:currentPage', 2)
          emit('change', 2)
        },
      })
  },
})

function setState(hasData: boolean): void {
  const account = createFinanceAccount()
  const income = createFinanceCategory({ id: 4, category_type: 'income', name: '薪資' })
  const expense = createFinanceCategory()
  mocks.createState.mockReturnValue({
    accountFilterOptions: computed(() => [{ id: account.id, label: account.name }]),
    accounts: ref([account]),
    changePage: mocks.changePage,
    editingItem: ref(null),
    expenseCategories: computed(() => [expense]),
    handleDateChange: mocks.handleDateChange,
    handleDelete: mocks.handleDelete,
    retrySync: mocks.retrySync,
    handleSearch: mocks.handleSearch,
    handleSubmit: vi.fn(),
    incomeCategories: computed(() => [income]),
    isLoading: ref(false),
    isSubmitting: ref(false),
    list: ref(hasData ? [createFinanceTransaction()] : []),
    openCreate: mocks.openCreate,
    openEdit: mocks.openEdit,
    queryParams: reactive({ page: 1, per_page: 20 }),
    resetFilters: mocks.resetFilters,
    selectedEndDate: ref('2026-07-31'),
    selectedStartDate: ref('2026-07-01'),
    showDialog: ref(false),
    total: ref(hasData ? 30 : 0),
    transactionTypeFilterOptions: [
      { label: '收入', value: 'income' },
      { label: '支出', value: 'expense' },
    ],
  })
}

function mountView(): ReturnType<typeof mount> {
  return mount(FinanceTransactionView, {
    global: {
      components: { BaseDateRangePicker },
      stubs: {
        BaseEmptyState: BaseEmptyStateStub,
        BaseLoading: true,
        BasePagination: BasePaginationStub,
        ElButton: ElButtonStub,
        ElDatePicker: ElDatePickerStub,
        ElIcon: true,
        ElOption: ElOptionStub,
        ElSelect: ElSelectViewStub,
        TransactionFormDialog: true,
        TransactionListItem: TransactionListItemStub,
      },
    },
  })
}

describe('FinanceTransactionView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('空狀態與 FAB 均開啟新增交易', async () => {
    setState(false)
    const wrapper = mountView()

    await wrapper.get('[data-test="empty-action"]').trigger('click')
    await wrapper.get('button[aria-label="新增交易"]').trigger('click')
    expect(mocks.openCreate).toHaveBeenCalledTimes(2)
  })

  it('篩選控制項具名稱，並轉送類型、日期與重設事件', async () => {
    setState(false)
    const wrapper = mountView()

    expect(wrapper.find('[aria-label="篩選帳戶"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="篩選交易類型"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="篩選開始日期"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="篩選結束日期"]').exists()).toBe(true)
    expect(wrapper.findAll('[aria-hidden="true"]')).toHaveLength(2)

    await wrapper.get('[aria-label="篩選帳戶"]').trigger('click')
    await wrapper.get('[aria-label="篩選開始日期"]').trigger('click')
    await wrapper.get('[aria-label="篩選結束日期"]').trigger('click')
    const reset = wrapper.findAll('button').find((button) => button.text() === '重設篩選')
    await reset?.trigger('click')

    expect(mocks.handleSearch).toHaveBeenCalledTimes(1)
    expect(mocks.handleDateChange).toHaveBeenNthCalledWith(1, {
      start: '2026-07-01',
      end: '2026-07-31',
    })
    expect(mocks.handleDateChange).toHaveBeenNthCalledWith(2, {
      start: '2026-07-01',
      end: '2026-07-01',
    })
    expect(mocks.resetFilters).toHaveBeenCalledTimes(1)
  })

  it('有資料時呈現筆數、列表與分頁並轉送操作', async () => {
    setState(true)
    const wrapper = mountView()

    expect(wrapper.text()).toContain('共 30 筆')
    expect(wrapper.text()).toContain('午餐店')
    expect(wrapper.find('[aria-label="每頁筆數"]').exists()).toBe(true)
    await wrapper.get('[data-test="edit-transaction"]').trigger('click')
    await wrapper.get('[data-test="delete-transaction"]').trigger('click')
    await wrapper.get('[data-test="pagination"]').trigger('click')
    expect(mocks.openEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 9 }))
    expect(mocks.handleDelete).toHaveBeenCalledWith(9)
    await wrapper.get('[data-test="retry-transaction"]').trigger('click')
    expect(mocks.retrySync).toHaveBeenCalledWith('fixture-transaction-uuid-1')
    expect(mocks.changePage).toHaveBeenCalledWith(2)
  })
})
