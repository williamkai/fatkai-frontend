import { describe, expect, it } from 'vitest'
import { createWorkoutSet } from '../test/fixtures'
import { formatWorkoutSetLine, groupSetsByExercise } from './workoutSetDisplay'

describe('workoutSetDisplay', () => {
  it('格式化重量、次數與可選 RPE，並保留合法零值', () => {
    expect(formatWorkoutSetLine(createWorkoutSet())).toBe('80kg × 8 @RPE 8')
    expect(formatWorkoutSetLine(createWorkoutSet({ reps: 1, rpe: 0, weight: 12.5 }))).toBe(
      '12.5kg × 1 @RPE 0',
    )
    expect(formatWorkoutSetLine(createWorkoutSet({ rpe: null }))).toBe('80kg × 8')
  })

  it('依動作分組並以 set_order 排序，不改動輸入陣列', () => {
    const sets = [
      createWorkoutSet({ exercise_id: 20, exercise_name: '臥推', id: 4, set_order: 2 }),
      createWorkoutSet({ exercise_id: 10, id: 3, set_order: null }),
      createWorkoutSet({ exercise_id: 10, id: 1, set_order: 1 }),
      createWorkoutSet({ exercise_id: 20, exercise_name: '臥推', id: 2, set_order: 1 }),
    ]
    const originalIds = sets.map((set) => set.id)

    const groups = groupSetsByExercise(sets)

    expect(groups.map((group) => group.exerciseId)).toEqual([10, 20])
    expect(groups[0]?.sets.map((set) => set.id)).toEqual([1, 3])
    expect(groups[1]?.sets.map((set) => set.id)).toEqual([2, 4])
    expect(sets.map((set) => set.id)).toEqual(originalIds)
  })

  it('名稱缺失時提供穩定 fallback', () => {
    const groups = groupSetsByExercise([
      createWorkoutSet({ exercise_name: null, exercise_part: null }),
    ])

    expect(groups[0]).toMatchObject({
      name: '未知動作',
      part: null,
    })
  })
})
