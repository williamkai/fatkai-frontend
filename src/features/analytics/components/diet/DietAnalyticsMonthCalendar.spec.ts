import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDietDaily } from '../../test/fixtures'
import DietAnalyticsMonthCalendar from './DietAnalyticsMonthCalendar.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

describe('DietAnalyticsMonthCalendar', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 25, 23, 59, 30))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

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
    wrapper.unmount()
  })

  it('跨午夜後「今天」樣式會跟著刷新，而非停在掛載當下的日期', async () => {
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

    expect(wrapper.get('button[aria-label="2026-07-25，無飲食紀錄"]').classes()).toContain(
      'ring-indigo-400',
    )

    // 跨過午夜，等待下一次刷新（元件內以 60 秒為週期）
    vi.setSystemTime(new Date(2026, 6, 26, 0, 0, 30))
    await vi.advanceTimersByTimeAsync(60_000)
    await wrapper.vm.$nextTick()

    expect(wrapper.get('button[aria-label="2026-07-25，無飲食紀錄"]').classes()).not.toContain(
      'ring-indigo-400',
    )
    expect(wrapper.get('button[aria-label="2026-07-26，無飲食紀錄"]').classes()).toContain(
      'ring-indigo-400',
    )
    wrapper.unmount()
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
    wrapper.unmount()
  })
})
