import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createDietDaily } from '../../test/fixtures'
import DietAnalyticsMonthCalendar from './DietAnalyticsMonthCalendar.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

describe('DietAnalyticsMonthCalendar', () => {
  it('每個曆日按鈕提供完整日期與紀錄狀態名稱', () => {
    const wrapper = mount(DietAnalyticsMonthCalendar, {
      props: {
        year: 2026,
        month: 7,
        daily: [createDietDaily()],
      },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })

    expect(wrapper.find('button[aria-label="2026-07-01，有飲食紀錄"]').exists()).toBe(true)
    expect(wrapper.find('button[aria-label="2026-07-02，無飲食紀錄"]').exists()).toBe(true)
  })

  it('點選有／無紀錄日期顯示完整內容，切換月份清除選取', async () => {
    const wrapper = mount(DietAnalyticsMonthCalendar, {
      props: {
        year: 2026,
        month: 7,
        daily: [createDietDaily()],
      },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })

    await wrapper.get('button[aria-label="2026-07-01，有飲食紀錄"]').trigger('click')
    expect(wrapper.text()).toContain('熱量 2000 kcal')
    expect(wrapper.text()).toContain('蛋白質 120 g')

    await wrapper.get('button[aria-label="2026-07-02，無飲食紀錄"]').trigger('click')
    expect(wrapper.text()).toContain('2026-07-02 · 此日無飲食紀錄')

    await wrapper.setProps({ month: 8, daily: [] })
    expect(wrapper.text()).toContain('點選日期查看熱量與營養素')
  })
})
