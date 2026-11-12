import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createCheckoutPreview } from '../test/fixtures'
import ShopCheckoutSummary from './ShopCheckoutSummary.vue'

describe('ShopCheckoutSummary', (): void => {
  it('未選貨運方式只顯示小計與提示，有方法才顯示運費與總額', async (): Promise<void> => {
    const wrapper = mount(ShopCheckoutSummary, {
      props: {
        preview: createCheckoutPreview(),
        loading: false,
        hasMethod: false,
        unavailableVariants: [],
      },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    expect(wrapper.text()).toContain('請先選擇貨運方式')
    expect(wrapper.text()).not.toContain('總計')
    expect(wrapper.text()).toContain('NT$ 1,390')
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toBe('/shop/cart')
    await wrapper.setProps({ hasMethod: true })
    expect(wrapper.text()).toContain('總計NT$ 1,450')
    expect(wrapper.text()).toContain('運費NT$ 60')
    expect(wrapper.find('input').exists()).toBe(false)
  })
  it('列出無法購買的商品名稱，未知商品顯示規格 ID', (): void => {
    const wrapper = mount(ShopCheckoutSummary, {
      props: {
        preview: null,
        loading: false,
        hasMethod: true,
        unavailableVariants: [
          { variant_id: 10, product_name: '棒球帽', variant_name: '藍色' },
          { variant_id: 99, product_name: null, variant_name: null },
        ],
      },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    expect(wrapper.text()).toContain('棒球帽 藍色')
    expect(wrapper.text()).toContain('商品規格 #99')
  })
})
