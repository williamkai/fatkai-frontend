import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createEnergyBalanceInsightsResponse } from '../../test/fixtures'
import InsightsMetaSummary from './InsightsMetaSummary.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

describe('InsightsMetaSummary', () => {
  it('顯示查詢／有效區間、目標、覆蓋率與紀錄數', () => {
    const wrapper = mount(InsightsMetaSummary, {
      props: {
        meta: createEnergyBalanceInsightsResponse().meta,
      },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })

    expect(wrapper.text()).toContain('查詢 2026-07-01 ~ 2026-07-31 · 目標：減脂')
    expect(wrapper.text()).toContain('起 2026-07-01')
    expect(wrapper.text()).toContain('迄 2026-07-31')
    expect(wrapper.text()).toContain('3%')
    expect(wrapper.text()).toContain('1 日有紀錄 · 0 日補值')
  })

  it('覆蓋率未知時顯示破折號', () => {
    const meta = {
      ...createEnergyBalanceInsightsResponse().meta,
      diet_coverage_ratio: null,
    }
    const wrapper = mount(InsightsMetaSummary, {
      props: { meta },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })

    expect(wrapper.text()).toContain('—')
  })
})
