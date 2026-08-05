import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'

import HomeFeatureHighlights from './HomeFeatureHighlights.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('article', { 'data-test': 'feature-card' }, slots.default?.())
  },
})

function mountHighlights() {
  return mount(HomeFeatureHighlights, {
    global: {
      stubs: { BaseCard: BaseCardStub },
    },
  })
}

describe('HomeFeatureHighlights', () => {
  it('顯示飲食、健身、體態、同步四張功能卡片，圖示皆為裝飾性', () => {
    const wrapper = mountHighlights()

    expect(wrapper.findAll('[data-test="feature-card"]')).toHaveLength(4)
    expect(wrapper.text()).toContain('飲食紀錄')
    expect(wrapper.text()).toContain('健身紀錄')
    expect(wrapper.text()).toContain('體態紀錄')
    expect(wrapper.text()).toContain('隨時同步')
    expect(wrapper.findAll('img').every((image) => image.attributes('alt') === '')).toBe(true)
  })
})
