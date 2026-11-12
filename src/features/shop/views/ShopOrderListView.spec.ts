import { flushPromises, mount, RouterLinkStub, type VueWrapper } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BaseEmptyState from '@/components/Base/BaseEmptyState.vue'
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import BaseLoading from '@/components/Base/BaseLoading.vue'
import BasePagination from '@/components/Base/BasePagination.vue'
import ShopOrderCard from '../components/ShopOrderCard.vue'
import type { UseShopOrderListReturn } from '../composables/useShopOrderList'
import { createOrderListItem } from '../test/fixtures'
import ShopOrderListView from './ShopOrderListView.vue'

const mocks = vi.hoisted(() => ({ useShopOrderList: vi.fn() }))
vi.mock('../composables/useShopOrderList', () => ({ useShopOrderList: mocks.useShopOrderList }))

function createState(): UseShopOrderListReturn {
  return {
    orders: ref([]),
    total: ref(0),
    isLoading: ref(false),
    loadError: ref(false),
    queryParams: { page: 1, per_page: 20 },
    fetchOrders: vi.fn(),
    changePage: vi.fn(),
    setStatus: vi.fn(),
  }
}
function mountPage(state: UseShopOrderListReturn): VueWrapper {
  mocks.useShopOrderList.mockReturnValue(state)
  return mount(ShopOrderListView, {
    global: { stubs: { RouterLink: RouterLinkStub, BasePagination: true, BaseLoading: true } },
  })
}

describe('ShopOrderListView', (): void => {
  beforeEach((): void => {
    vi.clearAllMocks()
  })

  it('頁首顯示訂單圖示；空清單提供商品目錄連結', (): void => {
    const wrapper = mountPage(createState())
    expect(wrapper.get('h1').text()).toBe('我的訂單')
    expect(wrapper.get('h1 img').attributes('src')).toBe('/images/shop/checklist.png')
    expect(wrapper.getComponent(BaseEmptyState).props('title')).toBe('目前沒有訂單')
    expect(wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to'))).toEqual([
      '/shop',
      '/shop',
    ])
    expect(wrapper.findComponent(BasePagination).exists()).toBe(false)
  })

  it('載入時隱藏舊資料、空狀態、錯誤與分頁', (): void => {
    const state = createState()
    state.isLoading.value = true
    state.loadError.value = true
    state.orders.value = [createOrderListItem()]
    state.total.value = 21
    const wrapper = mountPage(state)
    expect(wrapper.getComponent(BaseLoading).props('active')).toBe(true)
    expect(wrapper.findComponent(ShopOrderCard).exists()).toBe(false)
    expect(wrapper.findComponent(BaseEmptyState).exists()).toBe(false)
    expect(wrapper.findComponent(BaseLoadError).exists()).toBe(false)
    expect(wrapper.findComponent(BasePagination).exists()).toBe(false)
  })

  it('錯誤狀態提供重試，優先於空清單與舊資料', async (): Promise<void> => {
    const state = createState()
    state.loadError.value = true
    const wrapper = mountPage(state)
    expect(wrapper.findComponent(BaseEmptyState).exists()).toBe(false)
    await wrapper.getComponent(BaseLoadError).get('button').trigger('click')
    expect(state.fetchOrders).toHaveBeenCalledOnce()
    expect(wrapper.findComponent(BasePagination).exists()).toBe(false)
  })

  it('卡片沿後端順序顯示，篩選與分頁交由 composable', async (): Promise<void> => {
    const state = createState()
    state.orders.value = [
      createOrderListItem({ order_number: 'new' }),
      createOrderListItem({ order_number: 'old' }),
    ]
    state.total.value = 21
    state.queryParams.status = 'paid'
    const wrapper = mountPage(state)
    expect(
      wrapper.findAllComponents(ShopOrderCard).map((card) => card.props('order').order_number),
    ).toEqual(['new', 'old'])
    const buttons = wrapper.get('[aria-label="訂單狀態篩選"]').findAll('button')
    expect(buttons.map((button) => button.text())).toEqual([
      '全部',
      '待付款',
      '已付款',
      '已取消',
      '已過期',
    ])
    expect(buttons[2]!.attributes('aria-pressed')).toBe('true')
    for (const button of buttons) await button.trigger('click')
    expect(vi.mocked(state.setStatus).mock.calls.map(([status]) => status)).toEqual([
      undefined,
      'pending_payment',
      'paid',
      'cancelled',
      'expired',
    ])
    const pagination = wrapper.getComponent(BasePagination)
    expect(pagination.props()).toMatchObject({ total: 21, pageSize: 20, currentPage: 1 })
    pagination.vm.$emit('change', 2)
    await flushPromises()
    expect(state.changePage).toHaveBeenCalledWith(2)
  })
})
