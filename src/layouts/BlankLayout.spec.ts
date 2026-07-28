import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import BlankLayout from './BlankLayout.vue'

describe('BlankLayout', () => {
  it('只保留全屏容器並渲染子路由', () => {
    const wrapper = mount(BlankLayout, {
      global: {
        stubs: {
          RouterView: defineComponent({
            setup() {
              return () => h('div', { 'data-test': 'blank-route-view' }, 'onboarding')
            },
          }),
        },
      },
    })

    expect(wrapper.get('[data-test="blank-route-view"]').text()).toBe('onboarding')
    expect(wrapper.find('header').exists()).toBe(false)
    expect(wrapper.find('footer').exists()).toBe(false)
  })
})
