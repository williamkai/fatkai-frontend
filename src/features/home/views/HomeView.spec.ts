import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'

import HomeView from './HomeView.vue'

function sectionStub(name: string) {
  return defineComponent({
    name,
    setup() {
      return () => h('section', { 'data-section': name })
    },
  })
}

function mountHomeView() {
  return mount(HomeView, {
    global: {
      stubs: {
        HomeDomainMigrationNotice: sectionStub('HomeDomainMigrationNotice'),
        HomeHero: sectionStub('HomeHero'),
        HomePainPoint: sectionStub('HomePainPoint'),
        HomeDataInsights: sectionStub('HomeDataInsights'),
        HomeFeatureHighlights: sectionStub('HomeFeatureHighlights'),
        HomePwaOffline: sectionStub('HomePwaOffline'),
        HomeModuleOverview: sectionStub('HomeModuleOverview'),
      },
    },
  })
}

describe('HomeView', () => {
  it('固定依序顯示域名提示、Hero、功能亮點與模組索引（不論登入狀態，功能入口在 /hub）', () => {
    const wrapper = mountHomeView()

    expect(
      wrapper.findAll('[data-section]').map((section) => section.attributes('data-section')),
    ).toEqual([
      'HomeDomainMigrationNotice',
      'HomeHero',
      'HomePainPoint',
      'HomeDataInsights',
      'HomeFeatureHighlights',
      'HomePwaOffline',
      'HomeModuleOverview',
    ])
    expect(wrapper.get('[aria-hidden="true"]').attributes('aria-hidden')).toBe('true')
  })
})
