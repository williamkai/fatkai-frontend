import { mount, RouterLinkStub } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import type { UseShopOrderDetailReturn } from '../composables/useShopOrderDetail'
import ShopPaymentForm from '../components/ShopPaymentForm.vue'
import { createOrder, createPayment, createSelectedStore } from '../test/fixtures'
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
    isStartingPayment: ref(false),
    isConfirming: ref(false),
    paymentForm: ref(null),
    isNotFound: ref(false),
    loadError: ref(false),
    notice: ref(''),
    isPaymentSucceeded: ref(false),
    reload: vi.fn(),
    cancel: vi.fn(),
    startPayment: vi.fn(),
    paymentFormError: vi.fn(),
  }
}
function mountPage(state: UseShopOrderDetailReturn): ReturnType<typeof mount> {
  mocks.useShopOrderDetail.mockReturnValue(state)
  return mount(ShopOrderDetailView, {
    global: { stubs: { RouterLink: RouterLinkStub, ShopPaymentForm: true } },
  })
}
describe('ShopOrderDetailView', (): void => {
  it('顯示中文狀態、台北時間、金額與收件資料，待付款可付款或取消', async (): Promise<void> => {
    const state = createState()
    const wrapper = mountPage(state)
    expect(wrapper.text()).toContain('SH202611122345ABCD')
    expect(wrapper.text()).toContain('待付款')
    expect(wrapper.text()).toContain('未出貨')
    expect(wrapper.text()).toContain('2026-11-12 10:00')
    expect(wrapper.text()).toContain('付款期限')
    expect(wrapper.text()).toContain('總計NT$ 1,450')
    expect(wrapper.text()).toContain('台北市中正區測試路 1 號')
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toBe('/shop/orders')
    expect(wrapper.getComponent(RouterLinkStub).text()).toBe('返回我的訂單')
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual([
      '前往付款',
      '取消訂單',
    ])
    await wrapper.get('button').trigger('click')
    expect(state.startPayment).toHaveBeenCalledOnce()
    await wrapper.findAll('button')[1]!.trigger('click')
    expect(state.cancel).toHaveBeenCalledOnce()
  })
  it('上次失敗提供重付提示；超過付款時間只保留取消', async (): Promise<void> => {
    const state = createState()
    state.order.value = createOrder({ latest_payment_status: 'failed' })
    const wrapper = mountPage(state)
    expect(wrapper.text()).toContain('上次付款未成功，請重新付款')
    expect(wrapper.findAll('button')).toHaveLength(2)
    state.order.value = createOrder({ can_start_payment: false })
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('已超過可付款時間，請重新下單')
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual(['取消訂單'])
  })
  it('確認中提供可讀狀態且隱藏所有付款與取消操作', (): void => {
    const state = createState()
    state.isConfirming.value = true
    const wrapper = mountPage(state)
    expect(wrapper.get('[role="status"]').text()).toBe('付款結果確認中…')
    expect(wrapper.find('button').exists()).toBe(false)
  })
  it.each(['isStartingPayment', 'isCancelling'] as const)('%s 時兩個操作皆停用', (busy): void => {
    const state = createState()
    state[busy].value = true
    const wrapper = mountPage(state)
    expect(
      wrapper.findAll('button').every((button) => button.attributes('disabled') !== undefined),
    ).toBe(true)
    expect(wrapper.text()).toContain(busy === 'isStartingPayment' ? '正在前往付款...' : '取消中...')
  })
  it('付款成功以狀態提示顯示，不使用警告提示', async (): Promise<void> => {
    const state = createState()
    const wrapper = mountPage(state)
    expect(wrapper.text()).not.toContain('付款成功')
    state.isPaymentSucceeded.value = true
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[role="status"]').text()).toBe('付款成功')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })
  it('付款表單接收回應並將提交錯誤交回 composable', (): void => {
    const state = createState()
    state.paymentForm.value = createPayment()
    const wrapper = mountPage(state)
    const form = wrapper.getComponent(ShopPaymentForm)
    expect(form.props('payment')).toEqual(state.paymentForm.value)
    form.vm.$emit('error', '付款頁面無法開啟')
    expect(state.paymentFormError).toHaveBeenCalledWith('付款頁面無法開啟')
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
