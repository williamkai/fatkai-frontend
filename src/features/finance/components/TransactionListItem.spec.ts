import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFinanceAccount, createFinanceTransaction } from '../test/fixtures'
import TransactionListItem from './TransactionListItem.vue'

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

const BaseListActionsStub = defineComponent({
  name: 'BaseListActions',
  emits: {
    edit: (): boolean => true,
    delete: (): boolean => true,
  },
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'edit', onClick: () => emit('edit') }, 'edit'),
        h('button', { 'data-test': 'delete', onClick: () => emit('delete') }, 'delete'),
      ])
  },
})

function mountItem(transaction = createFinanceTransaction()): ReturnType<typeof mount> {
  return mount(TransactionListItem, {
    props: { transaction },
    global: {
      stubs: {
        BaseListActions: BaseListActionsStub,
        ElIcon: true,
        ElTag: true,
      },
    },
  })
}

describe('TransactionListItem', () => {
  beforeEach(() => {
    mocks.amountHidden = false
  })

  it.each([
    ['income', '+$120', '收入'],
    ['expense', '-$120', '支出'],
    ['transfer', '$120', '轉帳'],
    ['adjustment_add', '+$120', '調整增加'],
    ['adjustment_sub', '-$120', '調整減少'],
  ] as const)('依 %s 顯示符號與類型', (transactionType, amount, label) => {
    const wrapper = mountItem(
      createFinanceTransaction({
        transaction_type: transactionType,
        category: null,
        category_id: null,
      }),
    )

    expect(wrapper.text()).toContain(amount)
    expect(wrapper.text()).toContain(label)
  })

  it('手機摘要支援 click、Enter 與 Space 展開', async () => {
    const wrapper = mountItem(createFinanceTransaction({ description: '午餐', note: '同事聚餐' }))
    const summary = wrapper.get('[role="button"]')

    expect(summary.attributes('aria-expanded')).toBe('false')
    await summary.trigger('keydown', { key: 'Enter' })
    expect(summary.attributes('aria-expanded')).toBe('true')
    expect(wrapper.text()).toContain('同事聚餐')

    await summary.trigger('keydown', { key: ' ' })
    expect(summary.attributes('aria-expanded')).toBe('false')
    await summary.trigger('click')
    expect(summary.attributes('aria-expanded')).toBe('true')
  })

  it('寬螢幕單列也能 click／Enter 展開明細，與窄視窗共用同一個展開狀態', async () => {
    const wrapper = mountItem(createFinanceTransaction({ description: '午餐', note: '同事聚餐' }))
    const [mobileRow, desktopRow] = wrapper.findAll('[role="button"]')
    if (!mobileRow || !desktopRow) throw new Error('Expected mobile and desktop rows')
    const panel = (): ReturnType<typeof wrapper.get> =>
      wrapper.get(`#${desktopRow.attributes('aria-controls')}`)

    expect(desktopRow.attributes('aria-expanded')).toBe('false')
    expect(panel().attributes('style')).toContain('display: none')

    await desktopRow.trigger('click')
    expect(desktopRow.attributes('aria-expanded')).toBe('true')
    expect(mobileRow.attributes('aria-expanded')).toBe('true')
    expect(panel().attributes('style') ?? '').not.toContain('display: none')
    expect(panel().text()).toContain('同事聚餐')

    await desktopRow.trigger('keydown', { key: 'Enter' })
    expect(desktopRow.attributes('aria-expanded')).toBe('false')
  })

  it('寬螢幕單列的編輯／刪除不會順帶觸發展開', async () => {
    const wrapper = mountItem()
    const desktopRow = wrapper.findAll('[role="button"]')[1]
    // 單列內的操作按鈕是 DOM 中最後一組（窄視窗的在展開面板裡，單列的在列內）
    const inlineEdit = desktopRow?.find('[data-test="edit"]')
    await inlineEdit?.trigger('click')

    expect(wrapper.emitted('edit')).toHaveLength(1)
    expect(desktopRow?.attributes('aria-expanded')).toBe('false')
  })

  it('readonly 時不顯示編輯／刪除', () => {
    const wrapper = mount(TransactionListItem, {
      props: { transaction: createFinanceTransaction(), readonly: true },
      global: { stubs: { BaseListActions: BaseListActionsStub, ElIcon: true, ElTag: true } },
    })
    expect(wrapper.find('[data-test="edit"]').exists()).toBe(false)
  })

  it('顯示轉帳去向並轉送 edit/delete', async () => {
    const transaction = createFinanceTransaction({
      transaction_type: 'transfer',
      transfer_account_id: 2,
      transfer_account: {
        id: 2,
        name: '儲蓄帳戶',
        account_type: 'savings',
        currency: 'TWD',
      },
      account: createFinanceAccount({ id: 1, name: '薪轉帳戶' }),
    })
    const wrapper = mountItem(transaction)

    expect(wrapper.text()).toContain('→ 儲蓄帳戶')
    await wrapper.findAll('[data-test="edit"]')[0]?.trigger('click')
    await wrapper.findAll('[data-test="delete"]')[0]?.trigger('click')

    expect(wrapper.emitted('edit')?.[0]).toEqual([transaction])
    expect(wrapper.emitted('delete')?.[0]).toEqual([transaction.id])
  })

  it('隱藏模式不顯示交易金額或正負符號', () => {
    mocks.amountHidden = true
    const wrapper = mountItem()

    expect(wrapper.text()).toContain('****')
    expect(wrapper.text()).not.toContain('$120')
    expect(wrapper.text()).not.toContain('-$120')
  })

  it('local_sync_state 為 blocked：顯示「同步受阻」與重試鈕，點擊 emit retry-sync 帶 client_uuid', async () => {
    const wrapper = mountItem(
      createFinanceTransaction({ client_uuid: 'tx-uuid', local_sync_state: 'blocked' }),
    )

    const retry = wrapper.findAll('[data-test="retry-sync"]')
    expect(retry.length).toBeGreaterThan(0)
    await retry[0]!.trigger('click')

    expect(wrapper.emitted('retry-sync')?.[0]).toEqual(['tx-uuid'])
  })

  it('local_sync_state 為 pending：不顯示重試鈕；已同步則兩者都沒有', () => {
    const pending = mountItem(createFinanceTransaction({ local_sync_state: 'pending' }))
    expect(pending.find('[data-test="retry-sync"]').exists()).toBe(false)
    expect(pending.find('el-tag-stub[type="info"]').exists()).toBe(true)

    const synced = mountItem(createFinanceTransaction())
    expect(synced.find('[data-test="retry-sync"]').exists()).toBe(false)
    expect(synced.find('el-tag-stub[type="info"]').exists()).toBe(false)
  })
})
