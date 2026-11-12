import { mount, RouterLinkStub } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import type { UseShopOrderDetailReturn } from '../composables/useShopOrderDetail'
import { createOrder, createSelectedStore } from '../test/fixtures'
import ShopOrderDetailView from './ShopOrderDetailView.vue'

const mocks = vi.hoisted(() => ({ useShopOrderDetail: vi.fn() }))
vi.mock('../composables/useShopOrderDetail', () => ({
  useShopOrderDetail: mocks.useShopOrderDetail,
}))
beforeEach((): void => {
  vi.clearAllMocks()
})
function createState(): UseShopOrderDetailReturn {
  return {
    order: ref(createOrder()),
    isLoading: ref(false),
    isCancelling: ref(false),
    isNotFound: ref(false),
    loadError: ref(false),
    notice: ref(''),
    reload: vi.fn(),
    cancel: vi.fn(),
  }
}
function mountPage(state: UseShopOrderDetailReturn): ReturnType<typeof mount> {
  mocks.useShopOrderDetail.mockReturnValue(state)
  return mount(ShopOrderDetailView, { global: { stubs: { RouterLink: RouterLinkStub } } })
}
describe('ShopOrderDetailView', (): void => {
  it('顯示中文狀態、台北時間、金額與收件資料，待付款僅可取消', async (): Promise<void> => {
    const state = createState()
    const wrapper = mountPage(state)
    expect(wrapper.text()).toContain('SH202611122345ABCD')
    expect(wrapper.text()).toContain('待付款')
    expect(wrapper.text()).toContain('未出貨')
    expect(wrapper.text()).toContain('2026-11-12 10:00')
    expect(wrapper.text()).toContain('付款期限')
    expect(wrapper.text()).toContain('線上付款尚未開放')
    expect(wrapper.text()).toContain('總計NT$ 1,450')
    expect(wrapper.text()).toContain('台北市中正區測試路 1 號')
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toBe('/shop/orders')
    expect(wrapper.getComponent(RouterLinkStub).text()).toBe('返回我的訂單')
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual(['取消訂單'])
    await wrapper.get('button').trigger('click')
    expect(state.cancel).toHaveBeenCalledOnce()
  })
  it.each(['cancelled', 'expired'] as const)('%s 不顯示履約標籤及付款期限', (status): void => {
    const state = createState()
    state.order.value = createOrder({ status })
    const wrapper = mountPage(state)
    expect(wrapper.text()).not.toContain('未出貨')
    expect(wrapper.text()).not.toContain('付款期限')
    expect(wrapper.find('button').exists()).toBe(false)
  })
  it('已出貨顯示門市、追蹤號碼與出貨時間，隱藏付款期限及取消', (): void => {
    const state = createState()
    state.order.value = createOrder({
      status: 'paid',
      fulfilment_status: 'shipped',
      shipping_kind: 'store_pickup',
      ...createSelectedStore(),
      tracking_number: 'TRACK123',
      shipped_at: '2026-11-12T03:00:00Z',
      buyer_note: '<b>小心包裝</b>\n謝謝',
    })
    const wrapper = mountPage(state)
    expect(wrapper.text()).toContain('已付款')
    expect(wrapper.text()).toContain('已出貨')
    expect(wrapper.text()).toContain('7-ELEVEN 台北門市')
    expect(wrapper.text()).toContain('TRACK123')
    expect(wrapper.text()).toContain('2026-11-12 11:00')
    expect(wrapper.text()).not.toContain('付款期限')
    expect(wrapper.text()).not.toContain('線上付款尚未開放')
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.get('p.whitespace-pre-wrap').text()).toContain('<b>小心包裝</b>')
    expect(wrapper.find('b').exists()).toBe(false)
  })
  it('404 有目錄入口；一般載入錯誤可重試', async (): Promise<void> => {
    const state = createState()
    state.order.value = null
    state.isNotFound.value = true
    const wrapper = mountPage(state)
    expect(wrapper.text()).toContain('找不到此訂單')
    expect(wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to'))).toEqual([
      '/shop/orders',
      '/shop',
    ])
    state.isNotFound.value = false
    state.loadError.value = true
    await wrapper.vm.$nextTick()
    await wrapper.getComponent(BaseLoadError).get('button').trigger('click')
    expect(state.reload).toHaveBeenCalledOnce()
  })
})
