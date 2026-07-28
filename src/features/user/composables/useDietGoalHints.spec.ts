import { ref } from 'vue'
import { describe, expect, it } from 'vitest'
import type { BodyGoalType } from '../types'
import { useDietGoalHints } from './useDietGoalHints'

describe('useDietGoalHints', () => {
  it('依減脂、增肌與維持目標即時更新熱量與體重提示', () => {
    const goalType = ref<BodyGoalType>('cut')
    const hints = useDietGoalHints(goalType)

    expect(hints.calorieOffsetHint.value).toContain('負值')
    expect(hints.targetWeightHint.value).toContain('低於目前體重')

    goalType.value = 'bulk'
    expect(hints.calorieOffsetHint.value).toContain('正值')
    expect(hints.targetWeightHint.value).toContain('高於目前體重')

    goalType.value = 'maintain'
    expect(hints.calorieOffsetHint.value).toContain('設定 0')
    expect(hints.targetWeightHint.value).toContain('可選填')
  })

  it('onboarding 必填模式會使用維持目標的必填文案', () => {
    const hints = useDietGoalHints('maintain', {
      targetWeightRequired: true,
    })

    expect(hints.targetWeightHint.value).toBe('維持目標：請填寫欲維持的體重')
  })
})
