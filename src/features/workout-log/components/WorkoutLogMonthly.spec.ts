import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorkoutLog } from '../test/fixtures'
import WorkoutLogMonthly from './WorkoutLogMonthly.vue'

const SlotStub = defineComponent({
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

const DayDetailStub = defineComponent({
  name: 'WorkoutLogDayDetail',
  props: {
    date: { type: String, required: true },
    logs: { type: Array, required: true },
  },
  emits: {
    add: (date: string): boolean => date.length > 0,
    delete: (id: number): boolean => id > 0,
    edit: (log: object): boolean => Boolean(log),
  },
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-date': props.date, 'data-log-count': props.logs.length }, [
        h('button', { 'data-test': 'add', onClick: () => emit('add', props.date) }),
        props.logs[0]
          ? h('button', {
              'data-test': 'edit',
              onClick: () => emit('edit', props.logs[0] as object),
            })
          : null,
        props.logs[0]
          ? h('button', {
              'data-test': 'delete',
              onClick: () => emit('delete', (props.logs[0] as { id: number }).id),
            })
          : null,
      ])
  },
})

function mountMonthly(
  anchorDate = new Date(2026, 6, 15),
  logs = [createWorkoutLog({ start_time: new Date(2026, 6, 25, 10).toISOString() })],
): ReturnType<typeof mount> {
  return mount(WorkoutLogMonthly, {
    props: { anchorDate, logs },
    global: {
      stubs: {
        BaseCard: SlotStub,
        WorkoutLogDayDetail: DayDetailStub,
      },
    },
  })
}

describe('WorkoutLogMonthly', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 25, 12))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('當月預選今天，日期格提供完整日期與紀錄數', () => {
    const wrapper = mountMonthly()
    const today = wrapper.get('button[aria-label="2026-07-25，1 筆訓練紀錄"]')

    expect(wrapper.text()).toContain('2026 年 7 月 月曆')
    expect(today.attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-date]').attributes('data-log-count')).toBe('1')
  })

  it('點選其他日期更新詳情並原樣轉送新增、編輯、刪除', async () => {
    const log = createWorkoutLog({ start_time: new Date(2026, 6, 25, 10).toISOString() })
    const wrapper = mountMonthly(new Date(2026, 6, 15), [log])

    await wrapper.get('button[aria-label="2026-07-01，0 筆訓練紀錄"]').trigger('click')
    expect(wrapper.get('[data-date]').attributes('data-date')).toBe('2026-07-01')
    await wrapper.get('[data-test="add"]').trigger('click')
    expect(wrapper.emitted('add-log')?.[0]).toEqual(['2026-07-01'])

    await wrapper.get('button[aria-label="2026-07-25，1 筆訓練紀錄"]').trigger('click')
    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')
    expect(wrapper.emitted('select-log')?.[0]).toEqual([log])
    expect(wrapper.emitted('delete')?.[0]).toEqual([100])
  })

  it('L-070：訓練紀錄依台北曆日分組，不受裝置時區影響（與後端範圍篩選一致）', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    vi.setSystemTime(new Date('2026-09-01T02:00:00Z')) // 台北 09-01；洛杉磯 08-31
    const log = createWorkoutLog({ start_time: '2026-09-01T02:00:00Z' })
    const wrapper = mountMonthly(new Date(2026, 8, 15), [log])

    expect(wrapper.find('button[aria-label="2026-09-01，1 筆訓練紀錄"]').exists()).toBe(true)
    expect(wrapper.find('button[aria-label="2026-08-31，1 筆訓練紀錄"]').exists()).toBe(false)
    vi.unstubAllEnvs()
  })

  it('切換到非本月時預選該月一日', async () => {
    const wrapper = mountMonthly()
    await wrapper.setProps({ anchorDate: new Date(2026, 5, 15), logs: [] })

    expect(wrapper.get('[data-date]').attributes('data-date')).toBe('2026-06-01')
    expect(
      wrapper.get('button[aria-label="2026-06-01，0 筆訓練紀錄"]').attributes('aria-pressed'),
    ).toBe('true')
  })

  it('跨午夜後「今天」樣式會跟著刷新，而非停在掛載當下的日期', async () => {
    vi.setSystemTime(new Date(2026, 6, 25, 23, 59, 30))
    const wrapper = mountMonthly(new Date(2026, 6, 15), [])

    expect(wrapper.get('button[aria-label="2026-07-25，0 筆訓練紀錄"]').classes()).toContain(
      'ring-indigo-400',
    )

    // 跨過午夜，等待下一次刷新（元件內以 60 秒為週期）
    vi.setSystemTime(new Date(2026, 6, 26, 0, 0, 30))
    await vi.advanceTimersByTimeAsync(60_000)
    await wrapper.vm.$nextTick()

    expect(wrapper.get('button[aria-label="2026-07-25，0 筆訓練紀錄"]').classes()).not.toContain(
      'ring-indigo-400',
    )
    expect(wrapper.get('button[aria-label="2026-07-26，0 筆訓練紀錄"]').classes()).toContain(
      'ring-indigo-400',
    )
  })
})
