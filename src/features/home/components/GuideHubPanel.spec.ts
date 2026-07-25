import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { guideHubLinks } from '../data/guideModules'
import GuideHubPanel from './GuideHubPanel.vue'

describe('GuideHubPanel', () => {
  it('列出全部指南並以正規化路徑標示目前篇別', () => {
    const wrapper = mount(GuideHubPanel, {
      props: { currentPath: '/guide/diet/' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    const links = wrapper.findAllComponents(RouterLinkStub)
    const active = links.find((link) => link.props('to') === '/guide/diet')

    expect(wrapper.attributes('aria-label')).toBe('切換指南篇別')
    expect(links).toHaveLength(guideHubLinks.length)
    expect(links.map((link) => link.text())).toEqual(guideHubLinks.map(({ text }) => text))
    expect(active?.classes()).toContain('font-semibold')
  })
})
