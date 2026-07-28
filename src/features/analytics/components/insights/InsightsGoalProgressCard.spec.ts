import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createInsightsGoalProgress } from '../../test/fixtures'
import InsightsGoalProgressCard from './InsightsGoalProgressCard.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('section', [slots.header?.(), slots.default?.()])
  },
})

describe('InsightsGoalProgressCard', () => {
  it('進行中顯示百分比、剩餘重量、兩種週數與日期', () => {
    const wrapper = mount(InsightsGoalProgressCard, {
      props: {
        goalProgress: createInsightsGoalProgress(),
      },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })

    expect(wrapper.text()).toContain('目標體重進度')
    expect(wrapper.text()).toContain('尚差 3.50 kg')
    expect(wrapper.text()).toContain('30%')
    expect(wrapper.text()).toContain('12.0 週')
    expect(wrapper.text()).toContain('2026-09-23')
  })

  it('已達標時兩種 ETA 都顯示已達成且隱藏日期', () => {
    const wrapper = mount(InsightsGoalProgressCard, {
      props: {
        goalProgress: createInsightsGoalProgress({ goal_status: 'reached' }),
      },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })

    expect(wrapper.text()).toContain('已達標')
    expect(wrapper.text().match(/已達成/g)).toHaveLength(2)
    expect(wrapper.text()).not.toContain('2026-09-23')
  })
})
