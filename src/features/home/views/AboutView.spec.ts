import { mount, RouterLinkStub } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'

import { SITE_CONTACT } from '@/core/constants'
import AboutView from './AboutView.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('article', slots.default?.())
  },
})

describe('AboutView', () => {
  it('呈現技術棧、四階段 roadmap、安全說明與安全外部聯絡連結', () => {
    const wrapper = mount(AboutView, {
      global: {
        stubs: {
          BaseCard: BaseCardStub,
          ElIcon: true,
          RouterLink: RouterLinkStub,
        },
      },
    })
    const githubLink = wrapper.get(`a[href="${SITE_CONTACT.githubUrl}"]`)

    expect(wrapper.get('h1').text()).toContain('Kai Studio')
    expect(wrapper.text()).toContain('Vue 3')
    expect(wrapper.text()).toContain('Sliding Window')
    expect(wrapper.text()).toContain('Phase 1')
    expect(wrapper.text()).toContain('Phase 4')
    expect(wrapper.text()).toContain(SITE_CONTACT.email)
    expect(githubLink.attributes()).toMatchObject({
      'aria-label': '前往 GitHub（williamkai）',
      rel: 'noopener noreferrer',
      target: '_blank',
    })
    expect(wrapper.findComponent(RouterLinkStub).props('to')).toBe('/guide')
  })
})
