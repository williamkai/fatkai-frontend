import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createWorkoutDashboard, createWorkoutSet } from '../../test/fixtures'
import type { SummaryPivotExercise } from '../../types'
import WorkoutAnalyticsExerciseTable from './WorkoutAnalyticsExerciseTable.vue'

function createExercise(overrides: Partial<SummaryPivotExercise> = {}): SummaryPivotExercise {
  const record = createWorkoutDashboard().parts_progress[0]!.exercises[0]!.daily_records[0]!
  return {
    exerciseId: 7,
    exerciseName: '臥推',
    dates: ['2026-07-01'],
    rows: [
      { metricLabel: '最大重量', values: [80] },
      { metricLabel: '總容量', values: [1920] },
    ],
    dailyRecords: [record],
    ...overrides,
  }
}

describe('WorkoutAnalyticsExerciseTable', () => {
  it('沒有日期時顯示空訊息', () => {
    const wrapper = mount(WorkoutAnalyticsExerciseTable, {
      props: {
        exercise: createExercise({ dates: [], rows: [], dailyRecords: [] }),
      },
    })

    expect(wrapper.text()).toContain('此動作目前沒有可顯示資料')
  })

  it('有 sets 的日期可展開並正確關聯 aria-controls', async () => {
    const wrapper = mount(WorkoutAnalyticsExerciseTable, {
      props: {
        exercise: createExercise(),
      },
      global: {
        stubs: {
          ElIcon: true,
          IEpArrowDown: true,
        },
      },
    })
    const button = wrapper.get('button[aria-controls="set-detail-2026-07-01"]')

    expect(button.attributes('aria-expanded')).toBe('false')
    await button.trigger('click')

    expect(button.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('#set-detail-2026-07-01').text()).toContain('80 kg × 8')
  })

  it('缺 display_text 時使用重量、次數與 RPE fallback，切換 exercise 會收合', async () => {
    const exercise = createExercise({
      dailyRecords: [
        {
          ...createWorkoutDashboard().parts_progress[0]!.exercises[0]!.daily_records[0]!,
          sets: [createWorkoutSet({ display_text: '', weight: 82.5, reps: 6, rpe: 9 })],
        },
      ],
    })
    const wrapper = mount(WorkoutAnalyticsExerciseTable, {
      props: { exercise },
      global: {
        stubs: {
          ElIcon: true,
          IEpArrowDown: true,
        },
      },
    })

    await wrapper.get('button').trigger('click')
    expect(wrapper.text()).toContain('82.5kg x 6 @RPE 9')

    await wrapper.setProps({ exercise: { ...exercise, exerciseId: 8 } })
    expect(wrapper.find('#set-detail-2026-07-01').exists()).toBe(false)
  })
})
