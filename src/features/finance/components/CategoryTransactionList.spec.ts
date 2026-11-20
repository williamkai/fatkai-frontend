import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { createFinanceTransaction } from '../test/fixtures'
import CategoryTransactionList from './CategoryTransactionList.vue'

const state = vi.hoisted(() => ({ value: null as unknown }))
vi.mock('../composables/useFinanceCategoryTransactions', () => ({
  useFinanceCategoryTransactions: () => state.value,
}))

const filter = {
  categoryId: 3,
  categoryName: '餐飲',
  transactionType: 'expense' as const,
  startDate: '2026-07-01',
  endDate: '2026-07-31',
}

function mountList(overrides: Record<string, unknown> = {}): ReturnType<typeof mount> {
  state.value = {
    list: ref([createFinanceTransaction()]),
    total: ref(1),
    isLoading: ref(false),
    loadError: ref(false),
    queryParams: { page: 1, per_page: 20 },
    fetchData: vi.fn(),
    changePage: vi.fn(),
    ...overrides,
  }
  return mount(CategoryTransactionList, {
    props: { filter },
    global: {
      stubs: {
        BaseLoading: true,
        BaseLoadError: { template: '<div data-test="error" />' },
        BaseEmptyState: { template: '<div data-test="empty" />' },
        BasePagination: { template: '<div data-test="pagination" />' },
        TransactionListItem: defineComponent({
          props: { transaction: { type: Object, default: null }, readonly: Boolean },
          setup: (props) => () =>
            h('div', { 'data-test': 'item', 'data-readonly': String(props.readonly) }),
        }),
      },
    },
  })
}

describe('CategoryTransactionList', () => {
  it('以唯讀方式列出交易，總筆數不超過一頁時不顯示分頁', () => {
    const wrapper = mountList()
    expect(wrapper.get('[data-test="item"]').attributes('data-readonly')).toBe('true')
    expect(wrapper.text()).toContain('共 1 筆')
    expect(wrapper.find('[data-test="pagination"]').exists()).toBe(false)
  })

  it('超過一頁顯示分頁；沒有資料顯示空狀態；載入失敗顯示重試', () => {
    expect(
      mountList({ total: ref(45) })
        .find('[data-test="pagination"]')
        .exists(),
    ).toBe(true)
    expect(
      mountList({ list: ref([]), total: ref(0) })
        .find('[data-test="empty"]')
        .exists(),
    ).toBe(true)
    expect(
      mountList({ loadError: ref(true) })
        .find('[data-test="error"]')
        .exists(),
    ).toBe(true)
  })
})
