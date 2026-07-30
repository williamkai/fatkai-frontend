import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import AuthLayout from './AuthLayout.vue'

describe('AuthLayout', () => {
  it('保留頂部導覽並渲染子路由，但不含頁尾', () => {
    const wrapper = mount(AuthLayout, {
      global: {
        stubs: {
          TheHeader: defineComponent({
            setup() {
              return () => h('div', { 'data-test': 'site-header' })
            },
          }),
          RouterView: defineComponent({
            setup() {
              return () => h('div', { 'data-test': 'auth-route-view' }, 'login')
            },
          }),
        },
      },
    })

    expect(wrapper.find('[data-test="site-header"]').exists()).toBe(true)
    expect(wrapper.get('[data-test="auth-route-view"]').text()).toBe('login')
    expect(wrapper.find('footer').exists()).toBe(false)
  })
})
