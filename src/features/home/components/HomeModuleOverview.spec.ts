import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { GUIDE_MODULES } from '../data/guideModules'
import HomeModuleOverview from './HomeModuleOverview.vue'

describe('HomeModuleOverview', () => {
  it('依紀錄、資料庫、其他分組列出所有模組，整張卡片連到對應指南', () => {
    const wrapper = mount(HomeModuleOverview, {
      global: {
        stubs: { RouterLink: RouterLinkStub },
      },
    })
    const guideTargets = wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to'))

    expect(wrapper.text()).toContain('所有功能')
    expect(wrapper.text()).toContain('開始紀錄')
    expect(wrapper.text()).toContain('建立自己的資料')
    expect(wrapper.text()).toContain('其他工具')
    const cardLinks = wrapper
      .findAllComponents(RouterLinkStub)
      .filter((link) => link.attributes('aria-label')?.endsWith('：前往指南'))
    expect(cardLinks).toHaveLength(GUIDE_MODULES.length)
    GUIDE_MODULES.forEach(({ guideLink, summary }) => {
      expect(wrapper.text()).toContain(summary)
      expect(guideTargets).toContainEqual(guideLink)
    })
    expect(
      wrapper.findAll('img').every((image) => image.attributes('aria-hidden') === 'true'),
    ).toBe(true)
  })
})
