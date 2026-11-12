import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AdminShopOrderTags from './AdminShopOrderTags.vue'

describe('AdminShopOrderTags', (): void => {
  it.each([
    ['pending_payment', '待付款', true],
    ['paid', '已付款', true],
    ['cancelled', '已取消', false],
    ['expired', '已過期', false],
  ] as const)('%s 使用共用標籤並按付款狀態決定履約標籤可見性', (status, label, show): void => {
    const wrapper = mount(AdminShopOrderTags, {
      props: { status, fulfilmentStatus: 'unfulfilled' },
      global: { stubs: { ElTag: { template: '<span><slot /></span>' } } },
    })
    expect(wrapper.text()).toContain(label)
    expect(wrapper.text().includes('未出貨')).toBe(show)
  })

  it.each([
    ['shipped', '已出貨'],
    ['completed', '已完成'],
  ] as const)('顯示履約標籤 %s', (fulfilmentStatus, label): void => {
    const wrapper = mount(AdminShopOrderTags, {
      props: { status: 'paid', fulfilmentStatus },
      global: { stubs: { ElTag: { template: '<span><slot /></span>' } } },
    })
    expect(wrapper.text()).toContain(label)
  })
})
