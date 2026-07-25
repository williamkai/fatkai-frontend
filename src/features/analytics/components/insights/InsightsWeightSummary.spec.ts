import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createEnergyBalanceInsightsResponse } from '../../test/fixtures'
import InsightsWeightSummary from './InsightsWeightSummary.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

describe('InsightsWeightSummary', () => {
  it('有效區間晚於最後實測時顯示區間末推估與正負變化', () => {
    const wrapper = mount(InsightsWeightSummary, {
      props: {
        weight: createEnergyBalanceInsightsResponse().weight!,
        effectiveEndDate: '2026-07-31',
        estimatedChangeKg: -1.61,
      },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })

    expect(wrapper.text()).toContain('70.00 kg')
    expect(wrapper.text()).toContain('-1.00 kg')
    expect(wrapper.text()).toContain('-1.61 kg')
    expect(wrapper.text()).toContain('區間末推估')
    expect(wrapper.text()).toContain('69.00 kg')
  })

  it('有效區間止於最後實測時隱藏延伸推估，未知理論值顯示破折號', () => {
    const response = createEnergyBalanceInsightsResponse()
    const wrapper = mount(InsightsWeightSummary, {
      props: {
        weight: response.weight!,
        effectiveEndDate: response.weight!.last_body_date,
        estimatedChangeKg: null,
      },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })

    expect(wrapper.text()).not.toContain('區間末推估')
    expect(wrapper.text()).toContain('—')
  })
})
