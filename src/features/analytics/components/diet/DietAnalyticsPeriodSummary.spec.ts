import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createDietAnalyticsResponse } from '../../test/fixtures'
import DietAnalyticsPeriodSummary from './DietAnalyticsPeriodSummary.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

describe('DietAnalyticsPeriodSummary', () => {
  it('全區間模式顯示日期、曆日、紀錄日與 rounded 平均值', () => {
    const response = createDietAnalyticsResponse()
    const wrapper = mount(DietAnalyticsPeriodSummary, {
      props: {
        meta: response.meta,
        stats: {
          ...response.stats,
          avg_calories_per_logged_day: 2000.6,
        },
        selectedMonth: null,
        monthBucket: null,
      },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })

    expect(wrapper.text()).toContain('查詢區間摘要')
    expect(wrapper.text()).toContain('2026-07-01 ~ 2026-07-31')
    expect(wrapper.text()).toContain('2001')
  })

  it('月份模式使用 bucket；選取月份但 bucket 缺失時不渲染卡片', async () => {
    const response = createDietAnalyticsResponse()
    const bucket = response.by_month[0]!
    const wrapper = mount(DietAnalyticsPeriodSummary, {
      props: {
        meta: response.meta,
        stats: response.stats,
        selectedMonth: { year: 2026, month: 7 },
        monthBucket: bucket,
      },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })

    expect(wrapper.text()).toContain('2026 年 7 月摘要')
    expect(wrapper.text()).toContain('1/31')

    await wrapper.setProps({ monthBucket: null })
    expect(wrapper.text()).toBe('')
  })
})
