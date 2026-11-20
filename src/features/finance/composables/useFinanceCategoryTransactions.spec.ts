import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CategoryTransactionFilter, TransactionQueryParams } from '../types'
import { useFinanceCategoryTransactions } from './useFinanceCategoryTransactions'

const mocks = vi.hoisted(() => ({
  fetchData: vi.fn(),
  queryParams: null as unknown as TransactionQueryParams,
  options: null as unknown,
}))

vi.mock('./useFinanceTransactions', () => ({
  useFinanceTransactions: (options: unknown) => {
    mocks.options = options
    return {
      list: ref([]),
      total: ref(0),
      isLoading: ref(false),
      loadError: ref(false),
      queryParams: mocks.queryParams,
      fetchData: mocks.fetchData,
      changePage: vi.fn(),
    }
  },
}))

const filter: CategoryTransactionFilter = {
  categoryId: 3,
  categoryName: '餐飲',
  transactionType: 'expense',
  startDate: '2026-07-01',
  endDate: '2026-07-31',
}

describe('useFinanceCategoryTransactions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.queryParams = reactive<TransactionQueryParams>({ page: 3, per_page: 50 })
  })

  it('套用分類、類型與區間（不含子分類），掛載後才讀取一次；讀取模式（線上／本機鏡像）交給 useFinanceTransactions', () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          useFinanceCategoryTransactions(filter)
          return () => h('div')
        },
      }),
    )

    expect(mocks.options).toEqual({ fetchListOnMount: false })
    expect(mocks.queryParams).toMatchObject({
      page: 1,
      per_page: 20,
      category_id: 3,
      include_child_categories: false,
      transaction_type: 'expense',
      start_date: '2026-07-01',
      end_date: '2026-07-31',
    })
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })
})
