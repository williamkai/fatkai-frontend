import { describe, expect, it } from 'vitest'
import {
  buildWorkoutSummarySelectionKey,
  parseWorkoutSummarySelectionKey,
} from './workoutSummarySelectionKey'

describe('workoutSummarySelectionKey', () => {
  it('可往返包含分隔符的部位名稱與動作 id', () => {
    const key = buildWorkoutSummarySelectionKey('胸::上胸', 7)

    expect(key).toBe('胸::上胸::7')
    expect(parseWorkoutSummarySelectionKey(key)).toEqual({
      partName: '胸::上胸',
      exerciseId: 7,
    })
  })

  it('拒絕空部位、缺少分隔符或非數字 id', () => {
    expect(parseWorkoutSummarySelectionKey('')).toBeNull()
    expect(parseWorkoutSummarySelectionKey('胸')).toBeNull()
    expect(parseWorkoutSummarySelectionKey('::7')).toBeNull()
    expect(parseWorkoutSummarySelectionKey('胸::abc')).toBeNull()
  })
})
