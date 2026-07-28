import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFinanceAccount } from '../test/fixtures'
import AccountCard from './AccountCard.vue'

const mocks = vi.hoisted(() => ({
  amountHidden: false,
}))

vi.mock('../composables/useFinancePrivacy', () => ({
  useFinancePrivacy: () => ({
    amountHidden: ref(mocks.amountHidden),
    maskAmount: (value: string): string => (mocks.amountHidden ? '****' : value),
    toggleAmountHidden: vi.fn(),
  }),
}))

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

const BaseCardActionsStub = defineComponent({
  name: 'BaseCardActions',
  emits: {
    edit: (): boolean => true,
    delete: (): boolean => true,
  },
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'edit', onClick: () => emit('edit') }, 'edit'),
        h('button', { 'data-test': 'close', onClick: () => emit('delete') }, 'close'),
      ])
  },
})

const SlotStub = defineComponent({
  setup(_, { slots }) {
    return () => h('span', slots.default?.())
  },
})

function mountCard(account = createFinanceAccount(), isChild = false): ReturnType<typeof mount> {
  return mount(AccountCard, {
    props: { account, isChild },
    global: {
      stubs: {
        BaseCard: BaseCardStub,
        BaseCardActions: BaseCardActionsStub,
        ElIcon: SlotStub,
        ElTag: SlotStub,
      },
    },
  })
}

describe('AccountCard', () => {
  beforeEach(() => {
    mocks.amountHidden = false
  })

  it('顯示資產帳戶餘額並轉送編輯、封存與分割事件', async () => {
    const account = createFinanceAccount({ current_balance: 1234.5, note: '主要帳戶' })
    const wrapper = mountCard(account)

    expect(wrapper.text()).toContain('銀行')
    expect(wrapper.text()).toContain('當前餘額')
    expect(wrapper.text()).toContain('TWD 1,234.5')
    expect(wrapper.text()).toContain('分割子帳')

    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="close"]').trigger('click')
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '分割子帳')
      ?.trigger('click')

    expect(wrapper.emitted('edit')?.[0]).toEqual([account])
    expect(wrapper.emitted('close')?.[0]).toEqual([account])
    expect(wrapper.emitted('add-child')?.[0]).toEqual([account])
  })

  it('父帳顯示 family balance，子帳不可再分割', () => {
    const parent = createFinanceAccount({
      is_leaf: false,
      is_bookable: false,
      family_balance: 5000,
    })
    const parentWrapper = mountCard(parent)

    expect(parentWrapper.text()).toContain('父帳')
    expect(parentWrapper.text()).toContain('本戶含子帳 TWD 5,000')
    expect(parentWrapper.text()).toContain('新增子帳')

    const childWrapper = mountCard(createFinanceAccount({ id: 2, parent_id: 1 }), true)
    expect(childWrapper.text()).toContain('子帳')
    expect(childWrapper.text()).not.toContain('分割子帳')
  })

  it('信用卡顯示欠款與可用額度，負債不可分割', () => {
    const wrapper = mountCard(
      createFinanceAccount({
        account_type: 'credit_card',
        account_nature: 'liability',
        current_balance: 3000,
        credit_card_settings: {
          id: 1,
          credit_limit: 10000,
          billing_day: 5,
          payment_due_day: 20,
          default_payment_account_id: null,
        },
      }),
    )

    expect(wrapper.text()).toContain('當前欠款')
    expect(wrapper.text()).toContain('可用額度 TWD 7,000')
    expect(wrapper.text()).toContain('負債')
    expect(wrapper.text()).not.toContain('分割子帳')
  })

  it('隱藏模式不洩漏餘額、family balance 或信用額度', () => {
    mocks.amountHidden = true
    const wrapper = mountCard(
      createFinanceAccount({
        account_type: 'credit_card',
        account_nature: 'liability',
        current_balance: 3000,
        credit_card_settings: {
          id: 1,
          credit_limit: 10000,
          billing_day: null,
          payment_due_day: null,
          default_payment_account_id: null,
        },
      }),
    )

    expect(wrapper.text()).toContain('****')
    expect(wrapper.text()).not.toContain('3,000')
    expect(wrapper.text()).not.toContain('7,000')
  })
})
