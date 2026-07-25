import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createWorkoutLog, createWorkoutSet } from '../test/fixtures'
import WorkoutLogDayDetail from './WorkoutLogDayDetail.vue'

function mountDetail(
  logs: ReturnType<typeof createWorkoutLog>[] = [createWorkoutLog()],
): ReturnType<typeof mount> {
  return mount(WorkoutLogDayDetail, {
    props: { date: '2026-07-25', logs },
    global: { stubs: { ElIcon: true } },
  })
}

describe('WorkoutLogDayDetail', () => {
  it('空日期顯示提示並可新增該日紀錄', async () => {
    const wrapper = mountDetail([])

    expect(wrapper.text()).toContain('這天沒有訓練紀錄')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('add')?.[0]).toEqual(['2026-07-25'])
  })

  it('摘要顯示時長、動作數、組數與容量，展開後依動作分組', async () => {
    const log = createWorkoutLog({
      duration_minutes: 90,
      sets: [
        createWorkoutSet({ id: 2, set_order: 2 }),
        createWorkoutSet({ id: 1, set_order: 1 }),
        createWorkoutSet({
          exercise_id: 20,
          exercise_name: '臥推',
          exercise_part: '胸',
          id: 3,
          set_order: 1,
        }),
      ],
      total_volume: 1234.4,
    })
    const wrapper = mountDetail([log])
    const expand = wrapper.get('button[aria-controls="workout-log-detail-100"]')

    expect(wrapper.text()).toContain('1 小時 30 分')
    expect(wrapper.text()).toContain('2 動作 · 3 組')
    expect(wrapper.text()).toContain('容量 1234 kg')
    expect(expand.attributes('aria-expanded')).toBe('false')
    await expand.trigger('click')

    expect(expand.attributes('aria-expanded')).toBe('true')
    expect(wrapper.text()).toContain('穩定完成')
    expect(wrapper.text()).toContain('80kg × 8 @RPE 8')
    expect(wrapper.text()).toContain('臥推')
  })

  it('編輯與刪除回傳正確資料，切換日期會收合詳情', async () => {
    const log = createWorkoutLog()
    const wrapper = mountDetail([log])
    await wrapper.get('button[aria-controls="workout-log-detail-100"]').trigger('click')

    await wrapper.get('button[aria-label="編輯 腿部訓練"]').trigger('click')
    await wrapper.get('button[aria-label="刪除 腿部訓練"]').trigger('click')
    expect(wrapper.emitted('edit')?.[0]).toEqual([log])
    expect(wrapper.emitted('delete')?.[0]).toEqual([100])

    await wrapper.setProps({ date: '2026-07-26' })
    expect(wrapper.find('#workout-log-detail-100').exists()).toBe(false)
  })
})
