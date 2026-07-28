import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorkoutLog } from '../test/fixtures'
import WorkoutLogWeekly from './WorkoutLogWeekly.vue'

const CardStub = defineComponent({
  name: 'WorkoutLogCard',
  props: { log: { type: Object, required: true } },
  emits: {
    click: (): boolean => true,
    delete: (): boolean => true,
  },
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-log-id': (props.log as { id: number }).id }, [
        h('button', { 'data-test': 'edit-log', onClick: () => emit('click') }),
        h('button', { 'data-test': 'delete-log', onClick: () => emit('delete') }),
      ])
  },
})

function mountWeekly(
  anchorDate: Date,
  logs: ReturnType<typeof createWorkoutLog>[] = [],
): ReturnType<typeof mount> {
  return mount(WorkoutLogWeekly, {
    props: { anchorDate, logs },
    global: { stubs: { ElIcon: true, WorkoutLogCard: CardStub } },
  })
}

describe('WorkoutLogWeekly', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 25, 12))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('目前週預選今天；非目前週預選週一而非錯用今天', () => {
    const current = mountWeekly(new Date(2026, 6, 25))
    expect(
      current.get('button[aria-label="2026-07-25，0 筆訓練紀錄"]').attributes('aria-pressed'),
    ).toBe('true')

    const past = mountWeekly(new Date(2026, 6, 8))
    expect(
      past.get('button[aria-label="2026-07-06，0 筆訓練紀錄"]').attributes('aria-pressed'),
    ).toBe('true')
    expect(past.find('button[aria-label^="在 2026-07-25 新增"]').exists()).toBe(false)
  })

  it('依本地日期放入正確日期格並轉送 edit/delete', async () => {
    const log = createWorkoutLog({ start_time: new Date(2026, 6, 8, 10).toISOString() })
    const wrapper = mountWeekly(new Date(2026, 6, 8), [log])

    expect(wrapper.get('button[aria-label="2026-07-08，1 筆訓練紀錄"]')).toBeTruthy()
    await wrapper.get('[data-test="edit-log"]').trigger('click')
    await wrapper.get('[data-test="delete-log"]').trigger('click')
    expect(wrapper.emitted('edit')?.[0]).toEqual([log])
    expect(wrapper.emitted('delete')?.[0]).toEqual([100])
  })

  it('日期選擇與快速標籤使用所選日期', async () => {
    const wrapper = mountWeekly(new Date(2026, 6, 8))
    await wrapper.get('button[aria-label="2026-07-09，0 筆訓練紀錄"]').trigger('click')
    const quickTag = wrapper.findAll('button').find((button) => button.text().includes('胸部訓練'))
    await quickTag?.trigger('click')

    expect(wrapper.emitted('quick-create')?.slice(-1)[0]).toEqual(['2026-07-09', '胸部訓練'])
  })
})
