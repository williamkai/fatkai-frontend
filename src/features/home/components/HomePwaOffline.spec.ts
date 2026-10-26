import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { describe, expect, it } from 'vitest'

import HomePwaOffline from './HomePwaOffline.vue'

const GuideLinkStub = defineComponent({
  name: 'GuideLink',
  props: { type: { type: String, required: true }, fallback: { type: null, default: null } },
  template: '<a><slot /></a>',
})

describe('HomePwaOffline', () => {
  it('顯示 PWA 離線與記帳理財本機模式說明', () => {
    const wrapper = mount(HomePwaOffline, { global: { stubs: { GuideLink: GuideLinkStub } } })

    expect(wrapper.text()).toContain('安裝成 App')
    expect(wrapper.text()).toContain('記帳理財')
    const installGuide = wrapper.findComponent({ name: 'GuideLink' })
    expect(installGuide.props('type')).toBe('APP_INSTALL')
    expect(installGuide.props('fallback')).toBeNull()
  })
})
