import { mount } from '@vue/test-utils'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFinanceDashboard } from '../test/fixtures'
import FinanceDashboardView from './FinanceDashboardView.vue'

const mocks = vi.hoisted(() => ({
  dashboard: null as unknown as Ref<ReturnType<typeof createFinanceDashboard> | null>,
  fetchDashboard: vi.fn(),
  isLoading: null as unknown as Ref<boolean>,
  maskAmount: vi.fn((value: string): string => value),
}))

vi.mock('../composables/useFinanceDashboard', () => ({
  useFinanceDashboard: () => ({
    get dashboard(): Ref<ReturnType<typeof createFinanceDashboard> | null> {
      return mocks.dashboard
    },
    fetchDashboard: mocks.fetchDashboard,
    get isLoading(): Ref<boolean> {
      return mocks.isLoading
    },
  }),
}))

vi.mock('../composables/useFinancePrivacy', () => ({
  useFinancePrivacy: () => ({
    amountHidden: { value: false },
    maskAmount: mocks.maskAmount,
    toggleAmountHidden: vi.fn(),
  }),
}))

const BaseEmptyStateStub = defineComponent({
  name: 'BaseEmptyState',
  props: { title: { type: String, required: true } },
  emits: { action: (): boolean => true },
  setup(props, { emit }) {
    return () => h('button', { 'data-test': 'empty', onClick: () => emit('action') }, props.title)
  },
})

const SlotStub = defineComponent({
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

describe('FinanceDashboardView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.dashboard = ref(null)
    mocks.isLoading = ref(false)
    mocks.maskAmount.mockImplementation((value: string): string => value)
  })

  it('無資料時顯示重試狀態並重新載入', async () => {
    const wrapper = mount(FinanceDashboardView, {
      global: {
        stubs: {
          BaseEmptyState: BaseEmptyStateStub,
          BaseLoading: true,
        },
      },
    })

    expect(wrapper.text()).toContain('無法載入財務資訊')
    await wrapper.get('[data-test="empty"]').trigger('click')
    expect(mocks.fetchDashboard).toHaveBeenCalledTimes(1)
  })

  it('成功時組合摘要、帳戶、近期交易、預算與目標', () => {
    mocks.dashboard.value = createFinanceDashboard()
    const wrapper = mount(FinanceDashboardView, {
      global: {
        stubs: {
          BaseCard: SlotStub,
          BaseEmptyState: BaseEmptyStateStub,
          BaseLoading: true,
          DashboardAccountRow: defineComponent({
            props: { accounts: { type: Array, required: true } },
            setup() {
              return () => h('div', { 'data-test': 'accounts' })
            },
          }),
          DashboardBudgetRow: defineComponent({
            props: { budgets: { type: Array, required: true } },
            setup() {
              return () => h('div', { 'data-test': 'budgets' })
            },
          }),
          DashboardSummaryBar: defineComponent({
            props: { dashboard: { type: Object, required: true } },
            setup() {
              return () => h('div', { 'data-test': 'summary' })
            },
          }),
          ElProgress: true,
        },
      },
    })

    expect(wrapper.find('[data-test="summary"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="accounts"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="budgets"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('午餐店')
    expect(wrapper.text()).toContain('-$120')
    expect(wrapper.text()).toContain('旅遊基金')
  })

  it('近期交易金額沿用全域 privacy mask', () => {
    mocks.dashboard.value = createFinanceDashboard()
    mocks.maskAmount.mockReturnValue('****')
    const wrapper = mount(FinanceDashboardView, {
      global: {
        stubs: {
          BaseCard: SlotStub,
          BaseEmptyState: BaseEmptyStateStub,
          BaseLoading: true,
          DashboardAccountRow: true,
          DashboardBudgetRow: true,
          DashboardSummaryBar: true,
          ElProgress: true,
        },
      },
    })

    expect(wrapper.text()).toContain('****')
    expect(wrapper.text()).not.toContain('-$120')
  })
})
