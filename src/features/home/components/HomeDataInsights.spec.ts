import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import HomeDataInsights from './HomeDataInsights.vue'
import HomeInsightTourDialog from './HomeInsightTourDialog.vue'

const mountInsights = () =>
  mount(HomeDataInsights, { global: { stubs: { HomeInsightTourDialog: true } } })

describe('HomeDataInsights', () => {
  it('依序顯示總覽、體重熱量分析、訓練成長、花費分析四個數據洞察，圖示皆為裝飾性', () => {
    const wrapper = mountInsights()

    expect(wrapper.findAll('h3').map((heading) => heading.text())).toEqual([
      '總覽',
      '體重熱量分析',
      '訓練成長',
      '花費分析',
    ])
    expect(wrapper.findAll('img').every((image) => image.attributes('alt') === '')).toBe(true)
  })

  it('點擊卡片會以該洞察開啟導覽彈窗', async () => {
    const wrapper = mountInsights()

    await wrapper.get('button[aria-label="體重熱量分析：查看功能導覽"]').trigger('click')

    const dialog = wrapper.getComponent(HomeInsightTourDialog)
    expect(dialog.props('visible')).toBe(true)
    expect(dialog.props('insight')?.key).toBe('weight-energy-analysis')
  })
})
