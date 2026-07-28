import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createEnergyBalanceInsightsResponse } from '../../test/fixtures'
import InsightsTdeeCalibrationCard from './InsightsTdeeCalibrationCard.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('section', [slots.header?.(), slots.default?.()])
  },
})

describe('InsightsTdeeCalibrationCard', () => {
  it('顯示可信度、校正文案、差異、建議與 BMR 下限', () => {
    const wrapper = mount(InsightsTdeeCalibrationCard, {
      props: {
        calibration: createEnergyBalanceInsightsResponse().tdee_calibration!,
      },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })

    expect(wrapper.text()).toContain('維持熱量校正')
    expect(wrapper.text()).toContain('可信度：高')
    expect(wrapper.text()).toContain('依體重變化反推的代謝與公式估算接近')
    expect(wrapper.text()).toContain('-50 kcal/日')
    expect(wrapper.text()).toContain('2,050 kcal')
    expect(wrapper.text()).toContain('基礎代謝下限參考 1,650 kcal')
  })

  it('未知 note code 使用 fallback，null 校正值顯示破折號且隱藏建議', () => {
    const calibration = {
      ...createEnergyBalanceInsightsResponse().tdee_calibration!,
      actual_tdee_per_day: null,
      tdee_delta_per_day: null,
      calibrated_target_kcal: null,
      calibration_note_code: 'UNKNOWN',
    }
    const wrapper = mount(InsightsTdeeCalibrationCard, {
      props: { calibration },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })

    expect(wrapper.text()).toContain('無法顯示 TDEE 校正說明')
    expect(wrapper.text()).not.toContain('建議每日目標')
  })
})
