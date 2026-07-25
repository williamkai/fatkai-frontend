import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import InsightsEnergyChartLegend from './InsightsEnergyChartLegend.vue'

describe('InsightsEnergyChartLegend', () => {
  it('實線與虛線圖例使用各自色彩且裝飾線不進入 accessibility tree', () => {
    const wrapper = mount(InsightsEnergyChartLegend, {
      props: {
        items: [
          { name: '攝取', color: '#4338ca', dashed: false, strokeWidth: 3 },
          { name: '維持熱量', color: '#d97706', dashed: true, strokeWidth: 2 },
        ],
      },
    })
    const decorations = wrapper.findAll('li > span:first-child')

    expect(wrapper.text()).toContain('攝取')
    expect(wrapper.text()).toContain('維持熱量')
    expect(decorations[0]?.attributes('style')).toContain('background-color: rgb(67, 56, 202)')
    expect(decorations[1]?.classes()).toContain('border-dashed')
    expect(decorations.every((item) => item.attributes('aria-hidden') === 'true')).toBe(true)
  })
})
