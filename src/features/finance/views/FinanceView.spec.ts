import 'fake-indexeddb/auto'

import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import FinanceView from './FinanceView.vue'

vi.mock('@/core/offline/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: { value: false } }),
}))
vi.mock('@/core/offline/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: { value: true } }),
}))

const FinancePageTabsStub = defineComponent({
  name: 'FinancePageTabs',
  props: {
    modelValue: { type: String, required: true },
  },
  emits: {
    'update:modelValue': (value: string): boolean => value.length > 0,
  },
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', {
          'data-test': 'accounts',
          onClick: () => emit('update:modelValue', 'accounts'),
        }),
        h('button', {
          'data-test': 'reports',
          onClick: () => emit('update:modelValue', 'reports'),
        }),
      ])
  },
})

function viewStub(name: string): ReturnType<typeof defineComponent> {
  return defineComponent({
    name,
    setup() {
      return () => h('div', { 'data-test': name })
    },
  })
}

describe('FinanceView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('預設顯示 Dashboard，並依分頁只切換一個子 View', async () => {
    const wrapper = mount(FinanceView, {
      global: {
        stubs: {
          BasePageHeader: true,
          FinancePageTabs: FinancePageTabsStub,
          FinanceAccountView: viewStub('account-view'),
          FinanceBudgetView: viewStub('budget-view'),
          FinanceCategoryView: viewStub('category-view'),
          FinanceDashboardView: viewStub('dashboard-view'),
          FinanceGoalView: viewStub('goal-view'),
          FinanceReportView: viewStub('report-view'),
          FinanceTransactionView: viewStub('transaction-view'),
        },
      },
    })

    expect(wrapper.find('[data-test="dashboard-view"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="account-view"]').exists()).toBe(false)

    await wrapper.get('[data-test="accounts"]').trigger('click')
    expect(wrapper.find('[data-test="dashboard-view"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="account-view"]').exists()).toBe(true)

    await wrapper.get('[data-test="reports"]').trigger('click')
    expect(wrapper.find('[data-test="account-view"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="report-view"]').exists()).toBe(true)
  })
})
