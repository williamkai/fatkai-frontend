import { describe, expect, it } from 'vitest'
import { buildLinkedGoalSyncUpdate, computeGoalProgressPercentage } from './linkedGoalSync'

// 對照後端 app/features/finance/utils/linked_goal_sync.py::build_linked_goal_sync_update
describe('buildLinkedGoalSyncUpdate', () => {
  it('餘額達標且目前 active：自動變 completed', () => {
    const result = buildLinkedGoalSyncUpdate(10000, 10000, 'active')
    expect(result).toEqual({ currentAmount: 10000, status: 'completed' })
  })

  it('餘額低於目標且目前 completed：自動變回 active', () => {
    const result = buildLinkedGoalSyncUpdate(5000, 10000, 'completed')
    expect(result).toEqual({ currentAmount: 5000, status: 'active' })
  })

  it('未達標且目前 active：維持 active', () => {
    const result = buildLinkedGoalSyncUpdate(5000, 10000, 'active')
    expect(result).toEqual({ currentAmount: 5000, status: 'active' })
  })

  it('archived 是使用者手動狀態，不會被自動推翻，即使餘額已達標', () => {
    const result = buildLinkedGoalSyncUpdate(10000, 10000, 'archived')
    expect(result).toEqual({ currentAmount: 10000, status: 'archived' })
  })

  it('current_amount 一律用 roundHalfUp 對齊 2 位小數', () => {
    const result = buildLinkedGoalSyncUpdate(1234.005, 10000, 'active')
    expect(result.currentAmount).toBe(1234.01)
  })
})

describe('computeGoalProgressPercentage', () => {
  it('一般比例四捨五入到小數 1 位', () => {
    expect(computeGoalProgressPercentage(3333, 10000)).toBe(33.3)
  })

  it('超過 100% 時 clamp 在 100', () => {
    expect(computeGoalProgressPercentage(15000, 10000)).toBe(100)
  })

  it('target_amount <= 0 時回傳 0，避免除以零', () => {
    expect(computeGoalProgressPercentage(5000, 0)).toBe(0)
  })

  it('current_amount 為負時 clamp 在 0', () => {
    expect(computeGoalProgressPercentage(-500, 10000)).toBe(0)
  })
})
