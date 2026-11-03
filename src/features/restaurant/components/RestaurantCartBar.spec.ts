import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { urgentCart } from '../test/cartFixtures'
import RestaurantCartBar from './RestaurantCartBar.vue'

describe('RestaurantCartBar', () => {
  it('顯示份數、金額、紅色倒數並可開啟抽屜（M2、M13、M21）', async () => {
    const wrapper = mount(RestaurantCartBar, {
      props: { cart: urgentCart, now: Date.parse('2026-11-04T02:00:00Z') },
      global: {
        stubs: {
          ElButton: {
            emits: ['click'],
            template: '<button @click="$emit(\'click\')"><slot /></button>',
          },
        },
      },
    })
    expect(wrapper.text()).toContain('已選 2 份．$240．保留剩 02:00')
    expect(wrapper.get('.text-red-600').text()).toContain('02:00')
    expect(wrapper.classes().some((value) => value.includes('--site-bottom-nav-height'))).toBe(true)
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('open')).toHaveLength(1)
  })
})
