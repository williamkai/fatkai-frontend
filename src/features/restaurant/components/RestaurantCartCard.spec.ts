import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { cart } from '../test/cartFixtures'
import RestaurantCartCard from './RestaurantCartCard.vue'

describe('RestaurantCartCard', () => {
  it('呈現餐次、倒數、菜色、金額及菜單連結（M14）', () => {
    const wrapper = mount(RestaurantCartCard, {
      props: { cart, now: Date.parse('2026-11-04T02:00:00Z') },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    expect(wrapper.text()).toContain('午餐')
    expect(wrapper.text()).toContain('香煎雞腿 × 2 份')
    expect(wrapper.text()).toContain('金額合計 $240')
    expect(wrapper.text()).toContain('保留剩 20:00')
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toEqual({
      name: 'restaurant-session-menu',
      params: { id: 18 },
    })
  })
})
