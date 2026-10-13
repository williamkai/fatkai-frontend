import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createBudgetSummary } from '../../test/fixtures'
import DashboardBudgetRow from './DashboardBudgetRow.vue'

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

const ElProgressStub = defineComponent({
  name: 'ElProgress',
  props: {
    percentage: { type: Number, required: true },
    color: { type: String, required: true },
  },
  setup(props) {
    return () =>
      h('div', {
        'data-test': 'progress',
        'data-percentage': props.percentage,
        'data-color': props.color,
      })
  },
})

describe('DashboardBudgetRow', () => {
  beforeEach(() => {
    mocks.amountHidden = false
  })

  it('空列表顯示提示', () => {
    const wrapper = mount(DashboardBudgetRow, {
      props: { budgets: [] },
      global: { stubs: { ElProgress: ElProgressStub } },
    })

    expect(wrapper.text()).toContain('尚未設定任何預算')
  })

  it('有上限時顯示金額與進度顏色', () => {
    const wrapper = mount(DashboardBudgetRow, {
      props: { budgets: [createBudgetSummary({ total_spent: 18000 })] },
      global: { stubs: { ElProgress: ElProgressStub } },
    })

    expect(wrapper.text()).toContain('$18,000 / $20,000')
    expect(wrapper.get('[data-test="progress"]').attributes('data-percentage')).toBe('90')
    expect(wrapper.get('[data-test="progress"]').attributes('data-color')).toBe(
      'var(--status-warning)',
    )
  })

  it('無上限不顯示進度；隱藏模式不洩漏支出與上限', () => {
    mocks.amountHidden = true
    const wrapper = mount(DashboardBudgetRow, {
      props: {
        budgets: [createBudgetSummary({ total_limit: null, total_spent: 6000 })],
      },
      global: { stubs: { ElProgress: ElProgressStub } },
    })

    expect(wrapper.find('[data-test="progress"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('****')
    expect(wrapper.text()).not.toContain('$6,000')
  })
})
