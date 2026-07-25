import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import BaseLogo from './BaseLogo.vue'

const RouterLinkStub = defineComponent({
  name: 'RouterLink',
  props: {
    to: { type: [String, Object], required: true },
  },
  setup(props, { slots }) {
    return () => h('a', { href: String(props.to) }, slots.default?.())
  },
})

describe('BaseLogo', () => {
  it('連回首頁並提供品牌圖像替代文字與完整品牌名', () => {
    const wrapper = mount(BaseLogo, {
      global: {
        stubs: {
          RouterLink: RouterLinkStub,
        },
      },
    })

    expect(wrapper.get('a').attributes('href')).toBe('/')
    expect(wrapper.get('img').attributes('alt')).toBe('KAI.STUDIO')
    expect(wrapper.text()).toContain('KAI.STUDIO')
  })
})
