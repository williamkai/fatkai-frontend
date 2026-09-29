import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import HomeDataInsights from './HomeDataInsights.vue'
import HomeInsightTourDialog from './HomeInsightTourDialog.vue'

const mountInsights = () =>
  mount(HomeDataInsights, { global: { stubs: { HomeInsightTourDialog: true } } })

describe('HomeDataInsights', () => {
  it('顯示熱量、體重、訓練、花費四個數據洞察，圖示皆為裝飾性', () => {
    const wrapper = mountInsights()

    expect(wrapper.text()).toContain('熱量趨勢')
    expect(wrapper.text()).toContain('體重變化')
    expect(wrapper.text()).toContain('訓練成長')
    expect(wrapper.text()).toContain('花費分析')
    expect(wrapper.findAll('img').every((image) => image.attributes('alt') === '')).toBe(true)
  })

  it('點擊卡片會以該洞察開啟導覽彈窗', async () => {
    const wrapper = mountInsights()

    await wrapper.get('button[aria-label="體重變化：查看功能導覽"]').trigger('click')

    const dialog = wrapper.getComponent(HomeInsightTourDialog)
    expect(dialog.props('visible')).toBe(true)
    expect(dialog.props('insight')?.key).toBe('weight-trend')
  })
})
