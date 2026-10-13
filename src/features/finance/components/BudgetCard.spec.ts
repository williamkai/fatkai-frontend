import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createBudgetSummary, createFinanceBudget } from '../test/fixtures'
import BudgetCard from './BudgetCard.vue'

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
        h('button', { 'data-test': 'delete', onClick: () => emit('delete') }, 'delete'),
      ])
  },
})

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

const SlotStub = defineComponent({
  setup(_, { slots }) {
    return () => h('span', slots.default?.())
  },
})

function mountCard(props: {
  summary?: ReturnType<typeof createBudgetSummary>
  budget?: ReturnType<typeof createFinanceBudget>
}): ReturnType<typeof mount> {
  return mount(BudgetCard, {
    props,
    global: {
      stubs: {
        BaseCard: defineComponent({
          setup(_, { slots }) {
            return () => h('section', slots.default?.())
          },
        }),
        BaseCardActions: BaseCardActionsStub,
        ElIcon: SlotStub,
        ElProgress: ElProgressStub,
        ElTag: SlotStub,
        'i-ep-wallet': true,
      },
    },
  })
}

describe('BudgetCard', () => {
  beforeEach(() => {
    mocks.amountHidden = false
  })

  it('摘要顯示進度、剩餘、分類與日期並轉送操作 ID', async () => {
    const summary = createBudgetSummary()
    const wrapper = mountCard({ summary })

    expect(wrapper.text()).toContain('每月生活預算')
    expect(wrapper.text()).toContain('$6,000')
    expect(wrapper.text()).toContain('$20,000')
    expect(wrapper.text()).toContain('剩餘 $14,000')
    expect(wrapper.text()).toContain('餐飲')
    expect(wrapper.text()).toContain('2026-07-01 ~ 2026-07-31')
    expect(wrapper.get('[data-test="progress"]').attributes('data-percentage')).toBe('30')
    expect(wrapper.get('[data-test="progress"]').attributes('data-color')).toBe(
      'var(--status-success)',
    )

    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')
    expect(wrapper.emitted('edit')?.[0]).toEqual([5])
    expect(wrapper.emitted('delete')?.[0]).toEqual([5])
  })

  it('超支進度上限為 100 並顯示絕對超支金額', () => {
    const wrapper = mountCard({
      summary: createBudgetSummary({
        total_spent: 25000,
        total_remaining: -5000,
        is_over_total: true,
      }),
    })

    expect(wrapper.get('[data-test="progress"]').attributes('data-percentage')).toBe('100')
    expect(wrapper.get('[data-test="progress"]').attributes('data-color')).toBe(
      'var(--status-danger)',
    )
    expect(wrapper.text()).toContain('超支 $5,000')
  })

  it('只有 Budget 時顯示停用狀態但不渲染進度', () => {
    const wrapper = mountCard({ budget: createFinanceBudget({ is_active: false }) })

    expect(wrapper.text()).toContain('未啟用')
    expect(wrapper.find('[data-test="progress"]').exists()).toBe(false)
  })

  it('隱藏模式遮住總額、剩餘與分類支出', () => {
    mocks.amountHidden = true
    const wrapper = mountCard({ summary: createBudgetSummary() })

    expect(wrapper.text()).toContain('****')
    expect(wrapper.text()).not.toContain('$6,000')
    expect(wrapper.text()).not.toContain('$20,000')
    expect(wrapper.text()).not.toContain('$3,000')
  })
})
