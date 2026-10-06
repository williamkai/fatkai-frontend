import { describe, expect, it } from 'vitest'
import { resolveApiUrl } from '@/core/utils/url'
import { groupTraineeExercises } from './traineeWorkoutPresentation'
import type { TraineeWorkoutSet } from '../types'

function set(order: number, overrides: Partial<TraineeWorkoutSet> = {}): TraineeWorkoutSet {
  return {
    set_order: order,
    exercise_name: '深蹲',
    exercise_part: '腿',
    exercise_image_url: '/media/squat.png',
    weight: 60,
    reps: 10,
    rpe: null,
    rest_seconds: null,
    ...overrides,
  }
}

describe('groupTraineeExercises', () => {
  it('組數依原順序分組，解析 API 圖片網址且不改動原資料', () => {
    const sets = [set(3), set(1), set(2, { exercise_name: '臥推', exercise_part: '胸' })]
    const groups = groupTraineeExercises(sets)
    expect(groups.map((group) => group.name)).toEqual(['深蹲', '臥推'])
    expect(groups[0]?.sets.map((item) => item.set_order)).toEqual([1, 3])
    expect(groups[0]?.image).toBe(resolveApiUrl('/media/squat.png'))
    expect(groups[0]?.isImage).toBe(true)
    expect(sets.map((item) => item.set_order)).toEqual([3, 1, 2])
  })

  it('無動作圖片時以部位圖示呈現，已刪除動作仍保留組數', () => {
    const groups = groupTraineeExercises([
      set(1, { exercise_image_url: null }),
      set(2, { exercise_name: null, exercise_part: null, exercise_image_url: null }),
    ])
    expect(groups[0]?.image).toBe('/images/library/exercise/legs-2.png')
    expect(groups[1]?.name).toBe('（已刪除的動作）')
    expect(groups[1]?.sets).toHaveLength(1)
  })
})
