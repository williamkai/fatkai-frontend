import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { customerSession } from '../test/customerMenuFixtures'
import RestaurantSessionCard from './RestaurantSessionCard.vue'

describe('RestaurantSessionCard', () => {
  it('整張卡片連至對應的菜單，並顯示餐次資訊（L5）', () => {
    const wrapper = mount(RestaurantSessionCard, {
      props: { session: customerSession },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toEqual({
      name: 'restaurant-session-menu',
      params: { id: 18 },
    })
    expect(wrapper.text()).toContain('午餐')
    expect(wrapper.text()).toContain('取餐區間')
  })
  it('有購物車時顯示標示（M16）', () => {
    const wrapper = mount(RestaurantSessionCard, {
      props: { session: customerSession, cartBadge: '購物車 2 份．剩 05:00' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    expect(wrapper.text()).toContain('購物車 2 份．剩 05:00')
  })
})
