import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import type { TraineeWorkoutSession, TraineeWorkoutSet } from '../types'
import TraineeWorkoutLogCard from './TraineeWorkoutLogCard.vue'

function makeLog(): TraineeWorkoutSession {
  const sets: TraineeWorkoutSet[] = ['胸', '背', '腿', '其他'].map((part, index) => ({
    set_order: index + 1,
    exercise_name: `動作${index + 1}`,
    exercise_part: part,
    exercise_image_url: null,
    weight: 50,
    reps: 10,
    rpe: null,
    rest_seconds: null,
  }))
  return {
    id: 8,
    start_time: '2026-10-27T00:00:00Z',
    end_time: null,
    title: '全身訓練',
    note: '注意姿勢',
    duration_minutes: 40,
    total_volume: 2000,
    sets,
  }
}
const stubs = {
  ElIcon: true,
  'i-ep-arrow-right': true,
  ElImage: {
    props: ['src'],
    template: '<div><slot name="placeholder" /><slot name="error" /></div>',
  },
}
enableAutoUnmount(afterEach)

describe('TraineeWorkoutLogCard', () => {
  it('完整模式顯示摘要、三張縮圖、動作名與備註，點擊 emit 原紀錄', async () => {
    const log = makeLog()
    const wrapper = mount(TraineeWorkoutLogCard, { props: { log }, global: { stubs } })
    expect(wrapper.get('button').attributes('aria-label')).toBe('查看 全身訓練 的訓練詳情')
    for (const text of [
      '4 動作 · 4 組',
      '2000 kg',
      '40 分鐘',
      '動作1、動作2、動作3、動作4',
      '注意姿勢',
    ])
      expect(wrapper.text()).toContain(text)
    expect(wrapper.findAllComponents(stubs.ElImage)).toHaveLength(3)
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('open')).toEqual([[log]])
  })

  it('compact 模式只顯示兩張縮圖與基本摘要，未命名與未知圖片有 fallback', async () => {
    const log = makeLog()
    const wrapper = mount(TraineeWorkoutLogCard, {
      props: { log, compact: true },
      global: { stubs },
    })
    expect(wrapper.findAllComponents(stubs.ElImage)).toHaveLength(2)
    expect(wrapper.text()).not.toContain('2000 kg')
    expect(wrapper.text()).not.toContain('40 分鐘')
    expect(wrapper.text()).not.toContain('注意姿勢')
    await wrapper.setProps({
      compact: false,
      log: { ...log, title: null, note: null, duration_minutes: null, sets: [log.sets[3]!] },
    })
    expect(wrapper.text()).toContain('未命名訓練')
    expect(wrapper.text()).toContain('💪')
    expect(wrapper.text()).not.toContain('分鐘')
    await wrapper.setProps({ log: { ...log, sets: [] } })
    expect(wrapper.text()).toContain('0 動作 · 0 組')
    expect(wrapper.findAllComponents(stubs.ElImage)).toHaveLength(0)
  })
})
