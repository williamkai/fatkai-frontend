import { describe, expect, it } from 'vitest'
import { createWorkoutLog } from '../test/fixtures'
import {
  formatDurationMinutesLabel,
  formatWorkoutDurationLine,
  getWorkoutDurationMinutes,
} from './workoutDuration'

describe('workoutDuration', () => {
  it.each([
    [0, '0 分鐘'],
    [45, '45 分鐘'],
    [60, '1 小時'],
    [90, '1 小時 30 分'],
    [-1, '—'],
  ])('formatDurationMinutesLabel(%s) = %s', (minutes, expected) => {
    expect(formatDurationMinutesLabel(minutes)).toBe(expected)
  })

  it('優先採用合法的後端時長，包含 0 分鐘', () => {
    expect(getWorkoutDurationMinutes(createWorkoutLog({ duration_minutes: 75 }))).toBe(75)
    expect(getWorkoutDurationMinutes(createWorkoutLog({ duration_minutes: 0 }))).toBe(0)
  })

  it('缺少或無效後端時長時以起訖時間推算', () => {
    const log = createWorkoutLog({
      duration_minutes: Number.POSITIVE_INFINITY,
      end_time: '2026-07-25T03:30:00Z',
      start_time: '2026-07-25T02:00:00Z',
    })

    expect(getWorkoutDurationMinutes(log)).toBe(90)
    expect(
      getWorkoutDurationMinutes(
        createWorkoutLog({
          duration_minutes: -10,
          end_time: '2026-07-25T03:00:00Z',
          start_time: '2026-07-25T02:00:00Z',
        }),
      ),
    ).toBe(60)
  })

  it('相同曆日的舊跨午夜資料視為隔天結束', () => {
    const log = createWorkoutLog({
      duration_minutes: null,
      end_time: '2026-07-25T00:30:00Z',
      start_time: '2026-07-25T23:00:00Z',
    })

    expect(getWorkoutDurationMinutes(log)).toBe(90)
  })

  it('無結束時間或無效時間回傳 null，顯示時退回開始時刻', () => {
    const noEnd = createWorkoutLog({
      duration_minutes: null,
      end_time: null,
      start_time: '2026-07-25T02:05:00Z',
    })
    const invalid = createWorkoutLog({
      duration_minutes: null,
      end_time: 'invalid',
      start_time: 'invalid',
    })

    expect(getWorkoutDurationMinutes(noEnd)).toBeNull()
    expect(formatWorkoutDurationLine(noEnd)).toMatch(/開始$/)
    expect(getWorkoutDurationMinutes(invalid)).toBeNull()
    expect(formatWorkoutDurationLine(invalid)).toBe('—')
  })

  it('可直接格式化已取得的時長', () => {
    expect(formatWorkoutDurationLine(createWorkoutLog({ duration_minutes: 90 }))).toBe(
      '1 小時 30 分',
    )
  })
})
