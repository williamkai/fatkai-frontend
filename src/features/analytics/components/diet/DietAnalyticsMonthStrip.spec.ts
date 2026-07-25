import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createDietAnalyticsResponse } from '../../test/fixtures'
import type { MonthInRange } from '../../utils/dietAnalyticsRange'
import DietAnalyticsMonthStrip from './DietAnalyticsMonthStrip.vue'

const months: MonthInRange[] = [
  { year: 2026, month: 7, key: '2026-7', label: '7月' },
  { year: 2026, month: 8, key: '2026-8', label: '8月' },
]

describe('DietAnalyticsMonthStrip', () => {
  it('有紀錄月份可選，無紀錄月份 disabled，全部按鈕可清除', async () => {
    const july = {
      ...createDietAnalyticsResponse().by_month[0]!,
      year: 2026,
      month: 7,
      logged_day_count: 2,
    }
    const wrapper = mount(DietAnalyticsMonthStrip, {
      props: {
        byMonth: [july],
        selectedMonth: null,
        monthsInRange: months,
        spansMultipleYears: false,
        queryStartDate: '2026-07-01',
        queryEndDate: '2026-08-31',
      },
    })
    const buttons = wrapper.findAll('button')

    expect(buttons.map((button) => button.text())).toEqual(['全部', '7月', '8月'])
    expect(buttons[2]?.attributes('disabled')).toBeDefined()
    await buttons[1]?.trigger('click')
    await buttons[2]?.trigger('click')
    await buttons[0]?.trigger('click')

    expect(wrapper.emitted('select')).toEqual([[2026, 7]])
    expect(wrapper.emitted('clear')).toEqual([[]])
  })

  it('已選月份再次點擊會清除，跨年時使用含年份標籤', async () => {
    const december = {
      ...createDietAnalyticsResponse().by_month[0]!,
      year: 2025,
      month: 12,
    }
    const wrapper = mount(DietAnalyticsMonthStrip, {
      props: {
        byMonth: [december],
        selectedMonth: { year: 2025, month: 12 },
        monthsInRange: [{ year: 2025, month: 12, key: '2025-12', label: '2025/12' }],
        spansMultipleYears: true,
        queryStartDate: '2025-12-01',
        queryEndDate: '2026-01-31',
      },
    })

    expect(wrapper.text()).toContain('25年12月')
    await wrapper.findAll('button')[1]?.trigger('click')
    expect(wrapper.emitted('clear')).toEqual([[]])
  })
})
