import { afterEach, describe, expect, it, vi } from 'vitest'
import { computeGoalQuantityProgress, daysUntil, formatDaysUntilLabel } from './goalProgress'
import type { LifeGoal } from '../types'

describe('goalProgress', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it('daysUntil 以本地曆日比較，今天／明天／昨天回傳 0／1／-1', () => {
    vi.stubEnv('TZ', 'Asia/Taipei')
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 7, 25, 10, 0, 0))

    expect(daysUntil('2026-08-25')).toBe(0)
    expect(daysUntil('2026-08-26')).toBe(1)
    expect(daysUntil('2026-08-24')).toBe(-1)
  })

  it('daysUntil 在負 UTC 偏移時區不會把今天算成昨天（M-LC-04 迴歸）', () => {
    // UTC-5：本地 2026-08-25 10:00 換算成 UTC 是 2026-08-25 15:00，
    // 修復前的 bug 會用 new Date('2026-08-25') 解析成 UTC 午夜，
    // 再用本地時間 setHours(0,0,0,0) 歸零，結果被撥回 2026-08-24，導致誤判為已過期 1 天。
    vi.stubEnv('TZ', 'America/New_York')
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 7, 25, 10, 0, 0))

    expect(daysUntil('2026-08-25')).toBe(0)
    expect(formatDaysUntilLabel(daysUntil('2026-08-25'))).toBe('就是今天')
  })

  it('computeGoalQuantityProgress 的 weeklyPace 沿用 daysUntil，在負 UTC 偏移時區同樣不受影響', () => {
    vi.stubEnv('TZ', 'America/New_York')
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 7, 25, 10, 0, 0))

    const goal: Partial<LifeGoal> = {
      target_quantity: 70,
      current_quantity: 0,
      target_date: '2026-09-01',
    }

    const progress = computeGoalQuantityProgress(goal as LifeGoal)

    expect(progress).not.toBeNull()
    // 2026-08-25 -> 2026-09-01 剛好 7 天，weeklyPace 應為 remainingQuantity（70）
    expect(progress?.weeklyPace).toBe(70)
  })
})
