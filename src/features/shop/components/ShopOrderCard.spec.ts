import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createOrderListItem } from '../test/fixtures'
import type { OrderFulfilmentStatus, OrderStatus } from '../types/checkout'
import ShopOrderCard from './ShopOrderCard.vue'

describe('ShopOrderCard', (): void => {
  it('整張卡片連至 opaque 訂單詳情，顯示台北時間、摘要、總額與付款期限', (): void => {
    const order = createOrderListItem({ order_number: 'opaque/A?B', item_count: 3 })
    const wrapper = mount(ShopOrderCard, {
      props: { order },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toEqual({
      name: 'ShopOrderDetail',
      params: { orderNumber: 'opaque/A?B' },
    })
    expect(wrapper.text()).toContain('opaque/A?B')
    expect(wrapper.text()).toContain('2026-11-12 10:00')
    expect(wrapper.text()).toContain('棒球帽 等 3 件')
    expect(wrapper.text()).toContain('NT$ 1,450')
    expect(wrapper.text()).toContain('付款期限：2026-11-13 10:00')
    expect(wrapper.text()).toContain('待付款')
    expect(wrapper.text()).toContain('未出貨')
  })

  it.each<{ status: OrderStatus; label: string }>([
    { status: 'paid', label: '已付款' },
    { status: 'cancelled', label: '已取消' },
    { status: 'expired', label: '已過期' },
  ])('$status 隱藏付款期限，取消與過期也隱藏履約狀態', ({ status, label }): void => {
    const wrapper = mount(ShopOrderCard, {
      props: { order: createOrderListItem({ status }) },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    expect(wrapper.text()).toContain(label)
    expect(wrapper.text()).not.toContain('付款期限')
    expect(wrapper.text().includes('未出貨')).toBe(status === 'paid')
    expect(wrapper.text()).not.toContain('等 1 件')
  })

  it.each<{ fulfilment: OrderFulfilmentStatus; label: string }>([
    { fulfilment: 'shipped', label: '已出貨' },
    { fulfilment: 'completed', label: '已完成' },
  ])('已付款訂單顯示 $label，摘要以純文字顯示', ({ fulfilment, label }): void => {
    const wrapper = mount(ShopOrderCard, {
      props: {
        order: createOrderListItem({
          status: 'paid',
          fulfilment_status: fulfilment,
          summary: '<b>帽子</b>',
        }),
      },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    expect(wrapper.text()).toContain(label)
    expect(wrapper.text()).toContain('<b>帽子</b>')
    expect(wrapper.find('b').exists()).toBe(false)
  })
})
