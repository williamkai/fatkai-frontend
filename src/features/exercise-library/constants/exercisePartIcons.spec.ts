import { describe, expect, it } from 'vitest'
import { EXERCISE_PART_ICON_MAP, resolveExercisePartIcon } from './exercisePartIcons'

describe('resolveExercisePartIcon', () => {
  it.each([
    ['胸肌', EXERCISE_PART_ICON_MAP.胸],
    ['上背', EXERCISE_PART_ICON_MAP.背],
    ['腿後側', EXERCISE_PART_ICON_MAP.腿],
    ['核心穩定', EXERCISE_PART_ICON_MAP.核心],
    ['有氧運動', EXERCISE_PART_ICON_MAP.有氧],
  ])('%s 依包含的部位關鍵字解析圖示', (part, expected) => {
    expect(resolveExercisePartIcon(part)).toBe(expected)
  })

  it('空值使用全身圖示，未知部位安全退回 emoji', () => {
    expect(resolveExercisePartIcon(null)).toBe(EXERCISE_PART_ICON_MAP.全身)
    expect(resolveExercisePartIcon('   ')).toBe(EXERCISE_PART_ICON_MAP.全身)
    expect(resolveExercisePartIcon('靈活度')).toBe('💪')
  })
})
