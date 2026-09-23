import { mount } from '@vue/test-utils'
import { defineComponent, h, type PropType } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GITHUB_MARK_IMAGE_SRC, SITE_CONTACT, SITE_SEO } from '@/config/site'
import TheFooter from './TheFooter.vue'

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

function mountFooter(): ReturnType<typeof mount> {
  return mount(TheFooter, {
    global: { stubs: { RouterLink: RouterLinkStub, ElIcon: true } },
  })
}

describe('TheFooter', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('版權年份取當年，站名取自 config', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-03-01T00:00:00+08:00'))

    expect(mountFooter().text()).toContain(`© 2027 ${SITE_SEO.siteName}. All rights reserved.`)
  })

  it('提供關於頁連結與安全的外部聯絡連結', () => {
    const wrapper = mountFooter()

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
