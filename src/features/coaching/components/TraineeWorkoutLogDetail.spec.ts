import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import type { TraineeWorkoutSession } from '../types'
import TraineeWorkoutLogDetail from './TraineeWorkoutLogDetail.vue'

const log: TraineeWorkoutSession = {
  id: 8,
  start_time: '2026-10-26T18:00:00Z',
  end_time: null,
  duration_minutes: 45,
  title: '推日',
  note: '控制離心',
  total_volume: 900,
  sets: [
    {
      set_order: 2,
      exercise_name: '臥推',
      exercise_part: '胸',
      exercise_image_url: null,
      weight: 50,
      reps: 8,
      rpe: 8,
      rest_seconds: 90,
    },
    {
      set_order: 1,
      exercise_name: '臥推',
      exercise_part: '胸',
      exercise_image_url: null,
      weight: 40,
      reps: 10,
      rpe: null,
      rest_seconds: null,
    },
  ],
}
const stubs = {
  ElDrawer: {
    props: ['modelValue', 'title'],
    template: '<section><h2>{{ title }}</h2><slot /></section>',
  },
  ElImage: true,
  ElTag: true,
}
enableAutoUnmount(afterEach)

describe('TraineeWorkoutLogDetail', () => {
  it('依台北日期呈現摘要與備註，同動作合併、組數排序，缺 RPE 與組休顯示破折號', () => {
    const wrapper = mount(TraineeWorkoutLogDetail, {
      props: { visible: true, log },
      global: { stubs },
    })
    expect(wrapper.text()).toContain('2026-10-27 · 訓練紀錄')
    expect(wrapper.text()).toContain('900')
    expect(wrapper.text()).toContain('45')
    expect(wrapper.text()).toContain('控制離心')
    expect(wrapper.findAll('article')).toHaveLength(1)
    expect(wrapper.get('article').text()).toContain('動作 01')
    expect(wrapper.get('article').text()).toContain('2 組')
    expect(wrapper.get('caption').text()).toContain('臥推')
    expect(
      wrapper.findAll('tbody tr').map((row) => row.findAll('td').map((cell) => cell.text())),
    ).toEqual([
      ['1', '40', '10', '—', '—'],
      ['2', '50', '8', '8', '90'],
    ])
  })

  it('無 log 不顯示明細；空訓練顯示說明與標題／時長 fallback，抽屜關閉會 emit', async () => {
    const wrapper = mount(TraineeWorkoutLogDetail, {
      props: { visible: false, log: null },
      global: { stubs },
    })
    expect(wrapper.find('[data-test="trainee-log-detail"]').exists()).toBe(false)
    expect(wrapper.getComponent(stubs.ElDrawer).props()).toMatchObject({
      modelValue: false,
      title: '未命名訓練',
    })
    await wrapper.setProps({
      visible: true,
      log: { ...log, sets: [], title: null, note: null, duration_minutes: null },
    })
    expect(wrapper.text()).toContain('此筆訓練沒有動作明細')
    expect(wrapper.text()).toContain('—')
    expect(wrapper.text()).not.toContain('訓練備註')
    wrapper.getComponent(stubs.ElDrawer).vm.$emit('update:modelValue', false)
    expect(wrapper.emitted('update:visible')).toEqual([[false]])
  })
})
