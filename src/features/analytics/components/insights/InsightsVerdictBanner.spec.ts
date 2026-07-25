import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import InsightsVerdictBanner from './InsightsVerdictBanner.vue'

describe('InsightsVerdictBanner', () => {
  it.each([
    ['on_track', '符合目標', 'border-emerald-200'],
    ['mixed', '待觀察', 'border-amber-200'],
    ['off_track', '偏離目標', 'border-rose-200'],
    ['insufficient_data', '資料不足', 'border-gray-200'],
  ] as const)('%s 使用對應標籤與 theme', (status, label, borderClass) => {
    const wrapper = mount(InsightsVerdictBanner, {
      props: {
        status,
        message: '分析訊息',
      },
    })

    expect(wrapper.text()).toContain(`區間總評 · ${label}`)
    expect(wrapper.text()).toContain('分析訊息')
    expect(wrapper.classes()).toContain(borderClass)
  })
})
