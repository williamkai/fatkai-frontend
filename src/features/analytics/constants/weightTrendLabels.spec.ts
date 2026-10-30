import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import WeightTrendSummary from '../components/weight-trend/WeightTrendSummary.vue'
import WeightTrendGoalCard from '../components/weight-trend/WeightTrendGoalCard.vue'
import type {
  WeightTrendCurrent,
  WeightTrendGoal,
  WeightTrendGoalReason,
  WeightTrendRateClass,
} from '../types'

const stubs = {
  BaseCard: { template: '<section><slot /></section>' },
}

function current(overrides: Partial<WeightTrendCurrent> = {}): WeightTrendCurrent {
  return {
    trend_weight: 70,
    avg_7d: 70.2,
    rate_14d_kg_per_week: 0.3,
    rate_28d_kg_per_week: 0.4,
    rate_pct_per_week: 0.57,
    rate_class: 'moderate',
    is_plateau: false,
    ...overrides,
  }
}

function goal(overrides: Partial<WeightTrendGoal> = {}): WeightTrendGoal {
  return {
    target: 65,
    remaining_kg: 5,
    eta_earliest: null,
    eta_latest: null,
    reason: null,
    ...overrides,
  }
}

describe('weightTrendLabels 的使用者可見文案', () => {
  it.each<{ rateClass: WeightTrendRateClass; label: string }>([
    { rateClass: 'gaining', label: '體重上升中' },
    { rateClass: 'very_slow', label: '非常緩慢' },
    { rateClass: 'slow', label: '緩慢' },
    { rateClass: 'moderate', label: '穩健' },
    { rateClass: 'fast', label: '偏快' },
  ])('速度分類 $rateClass 在摘要顯示「$label」', ({ rateClass, label }) => {
    const wrapper = mount(WeightTrendSummary, {
      props: { current: current({ rate_class: rateClass }), latestWeek: null },
      global: { stubs },
    })
    expect(wrapper.text()).toContain(label)
    expect(wrapper.text()).not.toContain(rateClass)
    expect(wrapper.text()).toContain('單日波動屬正常，請以趨勢線為準')
    wrapper.unmount()
  })

  it.each<{ reason: WeightTrendGoalReason; label: string }>([
    { reason: 'no_trend_weight', label: '尚無趨勢體重，無法預估達標日' },
    { reason: 'insufficient_data', label: '近 28 天資料不足（至少 4 筆），暫時無法預估達標日' },
    { reason: 'wrong_direction', label: '目前體重走向與目標相反，無法預估達標日' },
    { reason: 'goal_reached', label: '已達成目標體重' },
  ])('無法預估原因 $reason 在目標卡顯示中文說明', ({ reason, label }) => {
    const wrapper = mount(WeightTrendGoalCard, {
      props: { goal: goal({ reason }) },
      global: { stubs },
    })
    expect(wrapper.text()).toContain(label)
    expect(wrapper.text()).toContain('65.00 kg')
    expect(wrapper.text()).not.toContain(reason)
    wrapper.unmount()
  })

  it('資料不足與平台期提示隨摘要狀態切換，週資料保留正負號', async () => {
    const wrapper = mount(WeightTrendSummary, {
      props: {
        current: current({
          avg_7d: null,
          rate_class: null,
          rate_28d_kg_per_week: null,
          is_plateau: true,
        }),
        latestWeek: {
          week_start: '2026-07-06',
          avg: 70.5,
          change_kg: 0.2,
          change_pct: 0.28,
          count: 2,
          low_confidence: true,
          min: 70,
          max: 71,
        },
      },
      global: { stubs },
    })
    expect(wrapper.text()).toContain('資料不足')
    expect(wrapper.text()).toContain('（資料不足）')
    expect(wrapper.text()).toContain('+0.20 kg')
    expect(wrapper.text()).toContain('近三週體重持平，可檢視飲食與活動量是否需要調整')

    await wrapper.setProps({ current: current(), latestWeek: null })
    expect(wrapper.text()).not.toContain('資料不足')
    expect(wrapper.text()).not.toContain('近三週體重持平')
    expect(wrapper.text()).toContain('-0.40 kg / 週')
    expect(wrapper.text()).toContain('70.20 kg')
    wrapper.unmount()
  })

  it.each([
    { remaining: 0, expected: '已達標' },
    { remaining: -2, expected: '尚須增 2.00 kg' },
    { remaining: 5, expected: '尚須減 5.00 kg' },
    { remaining: null, expected: '—' },
  ])('目標卡依剩餘 $remaining kg 顯示方向與日期範圍', ({ remaining, expected }) => {
    const wrapper = mount(WeightTrendGoalCard, {
      props: {
        goal: goal({
          remaining_kg: remaining,
          eta_earliest: '2026-10-01',
          eta_latest: '2026-10-15',
        }),
      },
      global: { stubs },
    })
    expect(wrapper.text()).toContain(expected)
    expect(wrapper.text()).toContain('2026-10-01 ~ 2026-10-15')
    wrapper.unmount()
  })
})
