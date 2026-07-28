import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFinanceDashboard } from '../../test/fixtures'
import DashboardSummaryBar from './DashboardSummaryBar.vue'

const mocks = vi.hoisted(() => ({
  amountHidden: false,
  toggleAmountHidden: vi.fn(),
}))

vi.mock('../../composables/useFinancePrivacy', () => ({
  useFinancePrivacy: () => ({
    amountHidden: ref(mocks.amountHidden),
    maskAmount: (value: string): string => (mocks.amountHidden ? '****' : value),
    toggleAmountHidden: mocks.toggleAmountHidden,
  }),
}))

function mountBar(dashboard = createFinanceDashboard()): ReturnType<typeof mount> {
  return mount(DashboardSummaryBar, {
    props: { dashboard },
    global: {
      stubs: {
        BaseCard: defineComponent({
          setup(_, { slots }) {
            return () => h('section', slots.default?.())
          },
        }),
        ElIcon: true,
      },
    },
  })
}

describe('DashboardSummaryBar', () => {
  beforeEach(() => {
    mocks.amountHidden = false
    mocks.toggleAmountHidden.mockReset()
  })

  it('顯示四項財務統計與負結餘狀態', () => {
    const wrapper = mountBar(
      createFinanceDashboard({
        net_worth: 1000,
        monthly_income: 60000,
        monthly_expense: 70000,
        monthly_balance: -10000,
      }),
    )

    expect(wrapper.text()).toContain('淨資產')
    expect(wrapper.text()).toContain('$1,000')
    expect(wrapper.text()).toContain('$60,000')
    expect(wrapper.text()).toContain('$70,000')
    expect(wrapper.text()).toContain('-$10,000')
  })

  it('隱藏模式遮住所有統計並提供顯示金額操作', async () => {
    mocks.amountHidden = true
    const wrapper = mountBar()
    const toggle = wrapper.findAll('button').find((button) => button.text().includes('顯示金額'))

    expect(wrapper.text()).toContain('****')
    expect(wrapper.text()).not.toContain('$60,000')
    await toggle?.trigger('click')
    expect(mocks.toggleAmountHidden).toHaveBeenCalledTimes(1)
  })
})
