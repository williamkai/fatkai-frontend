import { mount } from '@vue/test-utils'
import { defineComponent, h, type PropType } from 'vue'
import { describe, expect, it } from 'vitest'
import { GITHUB_MARK_IMAGE_SRC, SITE_CONTACT } from '@/core/constants'
import MainLayout from './MainLayout.vue'

const RouterLinkStub = defineComponent({
  name: 'RouterLink',
  props: {
    to: {
      type: [String, Object] as PropType<string | Record<string, unknown>>,
      required: true,
    },
  },
  setup(props, { attrs, slots }) {
    return () => h('a', { ...attrs, href: String(props.to) }, slots.default?.())
  },
})

describe('MainLayout', () => {
  it('組合全站 Header、子頁內容與安全的頁尾聯絡連結', () => {
    const wrapper = mount(MainLayout, {
      global: {
        stubs: {
          TheHeader: defineComponent({
            setup() {
              return () => h('div', { 'data-test': 'site-header' })
            },
          }),
          RouterView: defineComponent({
            setup() {
              return () => h('div', { 'data-test': 'route-view' })
            },
          }),
          RouterLink: RouterLinkStub,
          ElIcon: true,
        },
      },
    })

    expect(wrapper.find('[data-test="site-header"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="route-view"]').exists()).toBe(true)
    expect(wrapper.get('a[href="/about"]').text()).toBe('關於')

    const githubLink = wrapper.get(`a[href="${SITE_CONTACT.githubUrl}"]`)
    expect(githubLink.attributes('target')).toBe('_blank')
    expect(githubLink.attributes('rel')).toBe('noopener noreferrer')
    expect(githubLink.attributes('aria-label')).toContain('GitHub')
    expect(githubLink.get('img').attributes('src')).toBe(GITHUB_MARK_IMAGE_SRC)
    expect(githubLink.get('img').attributes('alt')).toBe('')
    expect(wrapper.text()).toContain(SITE_CONTACT.email)
  })
})
