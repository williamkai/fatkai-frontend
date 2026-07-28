import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFinanceAccount } from '../test/fixtures'
import FinanceAccountView from './FinanceAccountView.vue'

const mocks = vi.hoisted(() => ({
  createState: vi.fn(),
  openClose: vi.fn(),
  openCreate: vi.fn(),
  openEdit: vi.fn(),
  openPartition: vi.fn(),
  submitClose: vi.fn(),
  toggleAmountHidden: vi.fn(),
}))

vi.mock('../composables/useFinanceAccountPageFlow', () => ({
  useFinanceAccountPageFlow: () => mocks.createState(),
}))

const BaseEmptyStateStub = defineComponent({
  name: 'BaseEmptyState',
  emits: { action: (): boolean => true },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'empty-action', onClick: () => emit('action') })
  },
})

const SlotStub = defineComponent({
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

const AccountCardStub = defineComponent({
  name: 'AccountCard',
  props: {
    account: { type: Object, required: true },
    isChild: Boolean,
  },
  emits: {
    edit: (item: object): boolean => Boolean(item),
    close: (item: object): boolean => Boolean(item),
    addChild: (item: object): boolean => Boolean(item),
  },
  setup(props, { emit }) {
    const account = props.account as ReturnType<typeof createFinanceAccount>
    return () =>
      h('article', { 'data-test': `account-${account.id}`, 'data-child': props.isChild }, [
        account.name,
        h('button', { 'data-test': `edit-${account.id}`, onClick: () => emit('edit', account) }),
        h('button', { 'data-test': `close-${account.id}`, onClick: () => emit('close', account) }),
        h('button', {
          'data-test': `partition-${account.id}`,
          onClick: () => emit('addChild', account),
        }),
      ])
  },
})

const ElDialogStub = defineComponent({
  name: 'ElDialog',
  props: { modelValue: Boolean },
  emits: {
    'update:modelValue': (value: boolean): boolean => typeof value === 'boolean',
  },
  setup(props, { slots }) {
    return () =>
      props.modelValue
        ? h('section', { 'data-test': 'close-dialog' }, [slots.default?.(), slots.footer?.()])
        : null
  },
})

function setState(hasData: boolean, hidden = false, closing = false): void {
  const parent = createFinanceAccount({
    id: 1,
    name: '家庭資產',
    current_balance: 5000,
    family_balance: 6000,
    is_bookable: false,
    is_leaf: false,
  })
  const child = createFinanceAccount({
    id: 2,
    name: '日常子帳戶',
    current_balance: 1000,
    family_balance: 1000,
    parent_id: 1,
  })
  const liability = createFinanceAccount({
    id: 3,
    name: '信用卡',
    account_nature: 'liability',
    account_type: 'credit_card',
    current_balance: 2000,
    family_balance: 2000,
  })
  const amountHidden = ref(hidden)

  mocks.createState.mockReturnValue({
    amountHidden,
    closeTargetOptions: computed(() => []),
    closeTransferTargetId: ref(null),
    closingBalance: computed(() => 5000),
    closingItem: ref(closing ? parent : null),
    closingParentName: computed(() => null),
    editingItem: ref(null),
    getChildren: (parentId: number) => (parentId === parent.id ? [child] : []),
    handleAccountSubmit: vi.fn(),
    handlePartitionSubmit: vi.fn(),
    isCloseSubmitting: ref(false),
    isClosingChild: computed(() => false),
    isClosingLiability: computed(() => false),
    isLoading: ref(false),
    isPartitionSubmitting: ref(false),
    isSubmitting: ref(false),
    list: ref(hasData ? [parent, child, liability] : []),
    maskAmount: (value: string): string => (amountHidden.value ? '****' : value),
    netWorth: computed(() => 4000),
    openClose: mocks.openClose,
    openCreate: mocks.openCreate,
    openEdit: mocks.openEdit,
    openPartition: mocks.openPartition,
    parentForPartition: ref(null),
    rootAssetAccounts: computed(() => (hasData ? [parent] : [])),
    rootLiabilityAccounts: computed(() => (hasData ? [liability] : [])),
    showCloseDialog: ref(closing),
    showDialog: ref(false),
    showOptionalTransfer: computed(() => true),
    showPartitionDialog: ref(false),
    submitClose: mocks.submitClose,
    toggleAmountHidden: mocks.toggleAmountHidden,
    totalAssets: computed(() => 6000),
    totalLiabilities: computed(() => 2000),
  })
}

function mountView(): ReturnType<typeof mount> {
  return mount(FinanceAccountView, {
    global: {
      stubs: {
        AccountCard: AccountCardStub,
        AccountFormDialog: true,
        AccountPartitionDialog: true,
        BaseCard: SlotStub,
        BaseEmptyState: BaseEmptyStateStub,
        BaseLoading: true,
        ElButton: defineComponent({
          inheritAttrs: false,
          setup(_, { attrs, slots }) {
            return () => h('button', attrs, slots.default?.())
          },
        }),
        ElDialog: ElDialogStub,
        ElFormItem: SlotStub,
        ElIcon: true,
        ElOption: true,
        ElSelect: SlotStub,
      },
    },
  })
}

describe('FinanceAccountView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('空狀態與具名稱 FAB 都能開啟建立流程', async () => {
    setState(false)
    const wrapper = mountView()

    await wrapper.get('[data-test="empty-action"]').trigger('click')
    await wrapper.get('button[aria-label="新增帳戶"]').trigger('click')
    expect(mocks.openCreate).toHaveBeenCalledTimes(2)
  })

  it('渲染資產、子帳戶與負債，並轉送卡片操作', async () => {
    setState(true)
    const wrapper = mountView()

    expect(wrapper.text()).toContain('資產帳戶（1）')
    expect(wrapper.text()).toContain('負債帳戶（1）')
    expect(wrapper.get('[data-test="account-2"]').attributes('data-child')).toBe('true')

    await wrapper.get('[data-test="edit-1"]').trigger('click')
    await wrapper.get('[data-test="partition-1"]').trigger('click')
    await wrapper.get('[data-test="close-3"]').trigger('click')
    expect(mocks.openEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }))
    expect(mocks.openPartition).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }))
    expect(mocks.openClose).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }))
  })

  it('隱藏金額時連封存對話框餘額也不可洩漏', async () => {
    setState(true, true, true)
    const wrapper = mountView()

    expect(wrapper.text()).toContain('****')
    expect(wrapper.text()).not.toContain('$5,000.00')
    const confirmButton = wrapper
      .findAll('[data-test="close-dialog"] button')
      .find((button) => button.text().includes('確認封存'))
    await confirmButton?.trigger('click')
    expect(mocks.submitClose).toHaveBeenCalledTimes(1)
  })
})
