import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'

import { SITE_CONTACT } from '@/config/site'
import AboutView from './AboutView.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('article', slots.default?.())
  },
})

const GuideLinkStub = defineComponent({
  name: 'GuideLink',
  props: { type: { type: String, required: true }, fallback: { type: Object, default: null } },
  template: '<a><slot /></a>',
})

describe('AboutView', () => {
  it('呈現技術棧、四階段 roadmap、安全說明與安全外部聯絡連結', () => {
    const wrapper = mount(AboutView, {
      global: {
        stubs: {
          BaseCard: BaseCardStub,
          ElIcon: true,
          GuideLink: GuideLinkStub,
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
    const guideLink = wrapper.findComponent({ name: 'GuideLink' })
    expect(guideLink.props('type')).toBe('OVERVIEW')
    expect(guideLink.props('fallback')).toEqual({ name: 'Guide' })
  })
})
