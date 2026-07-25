import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createEnergyBalanceInsightsResponse } from '../../test/fixtures'
import InsightsEnergySummary from './InsightsEnergySummary.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('section', [slots.header?.(), slots.default?.()])
  },
})

describe('InsightsEnergySummary', () => {
  it('優先使用 adjusted track，顯示日均、累積、正負差額與 BMR', () => {
    const energy = createEnergyBalanceInsightsResponse().energy!
    const wrapper = mount(InsightsEnergySummary, {
      props: {
        energy,
        locfBmrKcal: 1650,
      },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })

    expect(wrapper.text()).toContain('熱量平衡（含補值）')
    expect(wrapper.text()).toContain('2,400 kcal/日')
    expect(wrapper.text()).toContain('累積 74,400 kcal')
    expect(wrapper.text()).toContain('-12,400 kcal')
    expect(wrapper.text()).toContain('基礎代謝參考：約 1,650 kcal/日')
  })

  it('兩種 track 都不存在時不渲染卡片', () => {
    const wrapper = mount(InsightsEnergySummary, {
      props: {
        energy: { recorded: null, adjusted: null },
        locfBmrKcal: null,
      },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })

    expect(wrapper.text()).toBe('')
  })
})
