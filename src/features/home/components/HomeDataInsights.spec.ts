import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import HomeDataInsights from './HomeDataInsights.vue'

describe('HomeDataInsights', () => {
  it('顯示熱量、體重、訓練、花費四個數據洞察，圖示皆為裝飾性', () => {
    const wrapper = mount(HomeDataInsights)

    expect(wrapper.text()).toContain('熱量趨勢')
    expect(wrapper.text()).toContain('體重變化')
    expect(wrapper.text()).toContain('訓練成長')
    expect(wrapper.text()).toContain('花費分析')
    expect(wrapper.findAll('img').every((image) => image.attributes('alt') === '')).toBe(true)
  })
})
