import { mount, RouterLinkStub } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'

import { GUIDE_MODULES } from '../data/guideModules'
import HomeModuleOverview from './HomeModuleOverview.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('article', { 'data-test': 'module-card' }, slots.default?.())
  },
})

describe('HomeModuleOverview', () => {
  it('依紀錄、資料庫、其他分組列出所有指南模組與有效導覽', () => {
    const wrapper = mount(HomeModuleOverview, {
      global: {
        stubs: {
          BaseCard: BaseCardStub,
          RouterLink: RouterLinkStub,
        },
      },
    })
    const guideTargets = wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to'))

    expect(wrapper.text()).toContain('開始紀錄')
    expect(wrapper.text()).toContain('建立自己的資料')
    expect(wrapper.text()).toContain('其他工具')
    expect(wrapper.findAll('[data-test="module-card"]')).toHaveLength(GUIDE_MODULES.length)
    GUIDE_MODULES.forEach(({ guideLink, summary }) => {
      expect(wrapper.text()).toContain(summary)
      expect(guideTargets).toContainEqual(guideLink)
    })
    expect(
      wrapper.findAll('img').every((image) => image.attributes('aria-hidden') === 'true'),
    ).toBe(true)
  })
})
