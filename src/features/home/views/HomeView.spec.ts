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

describe('HomeView', () => {
  it('依序組裝域名提示、Hero、新手步驟、模組索引與底部操作', () => {
    const wrapper = mount(HomeView, {
      global: {
        stubs: {
          HomeBottomActions: sectionStub('HomeBottomActions'),
          HomeDomainMigrationNotice: sectionStub('HomeDomainMigrationNotice'),
          HomeHero: sectionStub('HomeHero'),
          HomeJoinSteps: sectionStub('HomeJoinSteps'),
          HomeModuleOverview: sectionStub('HomeModuleOverview'),
        },
      },
    })

    expect(
      wrapper.findAll('[data-section]').map((section) => section.attributes('data-section')),
    ).toEqual([
      'HomeDomainMigrationNotice',
      'HomeHero',
      'HomeJoinSteps',
      'HomeModuleOverview',
      'HomeBottomActions',
    ])
    expect(wrapper.get('[aria-hidden="true"]').attributes('aria-hidden')).toBe('true')
  })
})
