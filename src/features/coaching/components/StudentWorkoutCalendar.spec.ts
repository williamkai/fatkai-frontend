import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import StudentWorkoutCalendar from './StudentWorkoutCalendar.vue'
import type { TraineeWorkoutSession } from '../types'

const log: TraineeWorkoutSession = {
  id: 8,
  start_time: '2026-02-02T01:00:00Z',
  end_time: null,
  duration_minutes: 30,
  title: '腿部訓練',
  note: null,
  total_volume: 600,
  sets: [],
}

const stubs = {
  TraineeWorkoutLogCard: {
    props: ['log'],
    template: '<button data-test="card" @click="$emit(\'open\', log)">{{ log.title }}</button>',
  },
}

describe('StudentWorkoutCalendar', () => {
  it('月曆從週一對齊；點選日期顯示當天訓練，卡片開啟同一筆明細', async () => {
    const wrapper = mount(StudentWorkoutCalendar, {
      props: {
        viewMode: 'month',
        dateRange: { start: '2026-02-01', end: '2026-02-28' },
        logDays: [{ date: '2026-02-02', logs: [log] }],
        isRangeIncomplete: false,
      },
      global: { stubs },
    })
    expect(wrapper.findAll('[data-date]')).toHaveLength(28)
    expect(
      wrapper
        .findAll('[aria-hidden="true"]')[0]
        ?.element.parentElement?.children[6]?.getAttribute('data-date'),
    ).toBe('2026-02-01')
    expect(wrapper.find('[data-test="student-week-board"]').exists()).toBe(false)
    await wrapper.get('[data-date="2026-02-02"]').trigger('click')
    expect(wrapper.get('[data-test="student-selected-day"]').text()).toContain('腿部訓練')
    await wrapper.get('[data-test="card"]').trigger('click')
    expect(wrapper.emitted('open')?.[0]).toEqual([log])
    wrapper.unmount()
  })

  it('週覽有七個日期，跨區間重設選取日；不完整資料不當作沒有紀錄', async () => {
    const wrapper = mount(StudentWorkoutCalendar, {
      props: {
        viewMode: 'week',
        dateRange: { start: '2026-02-02', end: '2026-02-08' },
        logDays: [{ date: '2026-02-02', logs: [log] }],
        isRangeIncomplete: false,
      },
      global: { stubs },
    })
    expect(wrapper.findAll('[data-date]')).toHaveLength(7)
    expect(wrapper.find('[data-test="student-week-board"]').exists()).toBe(true)
    await wrapper.get('[data-date="2026-02-03"]').trigger('click')
    expect(wrapper.get('[data-test="student-selected-day"]').text()).toContain('此日沒有符合搜尋')
    await wrapper.setProps({
      dateRange: { start: '2026-02-09', end: '2026-02-15' },
      isRangeIncomplete: true,
    })
    expect(wrapper.get('[data-date="2026-02-09"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-test="student-selected-day"]').text()).toContain(
      '此日資料可能尚未載入',
    )
    wrapper.unmount()
  })
})
