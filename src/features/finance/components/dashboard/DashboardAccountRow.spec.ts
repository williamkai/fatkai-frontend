import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFinanceAccount } from '../../test/fixtures'
import DashboardAccountRow from './DashboardAccountRow.vue'

const mocks = vi.hoisted(() => ({
  amountHidden: false,
}))

vi.mock('../../composables/useFinancePrivacy', () => ({
  useFinancePrivacy: () => ({
    amountHidden: ref(mocks.amountHidden),
    maskAmount: (value: string): string => (mocks.amountHidden ? '****' : value),
    toggleAmountHidden: vi.fn(),
  }),
}))

describe('DashboardAccountRow', () => {
  beforeEach(() => {
    mocks.amountHidden = false
  })

  it('空帳戶顯示明確狀態', () => {
    const wrapper = mount(DashboardAccountRow, {
      props: { accounts: [] },
      global: { stubs: { ElIcon: true, ElTag: true } },
    })

    expect(wrapper.text()).toContain('尚未建立任何帳戶')
  })

  it('只顯示 root，父帳按鈕同步 expanded/control 並展開子帳', async () => {
    const parent = createFinanceAccount({
      id: 1,
      name: '生活總帳',
      is_leaf: false,
      family_balance: 5000,
    })
    const child = createFinanceAccount({
      id: 2,
      name: '旅遊子帳',
      parent_id: 1,
      current_balance: 2000,
    })
    const wrapper = mount(DashboardAccountRow, {
      props: { accounts: [parent, child] },
      global: { stubs: { ElIcon: true, ElTag: true } },
    })
    const toggle = wrapper.get('button[aria-label="展開子帳"]')

    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(toggle.attributes('aria-controls')).toBe('dashboard-account-children-1')
    expect(wrapper.text()).not.toContain('旅遊子帳')

    await toggle.trigger('click')

    expect(toggle.attributes('aria-label')).toBe('收合子帳')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('#dashboard-account-children-1').text()).toContain('旅遊子帳')
  })

  it('隱藏模式同時遮住父帳 family balance、目前餘額與子帳餘額', async () => {
    mocks.amountHidden = true
    const parent = createFinanceAccount({
      id: 1,
      is_leaf: false,
      family_balance: 5000,
      current_balance: 3000,
    })
    const child = createFinanceAccount({ id: 2, parent_id: 1, current_balance: 2000 })
    const wrapper = mount(DashboardAccountRow, {
      props: { accounts: [parent, child] },
      global: { stubs: { ElIcon: true, ElTag: true } },
    })

    await wrapper.get('button').trigger('click')

    expect(wrapper.text()).toContain('****')
    expect(wrapper.text()).not.toContain('$5,000')
    expect(wrapper.text()).not.toContain('$3,000')
    expect(wrapper.text()).not.toContain('$2,000')
  })
})
