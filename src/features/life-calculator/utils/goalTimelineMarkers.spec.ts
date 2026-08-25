import { describe, expect, it } from 'vitest'

import type { LifeGoal } from '../types'
import { buildGoalUnitMarkers, goalUnitIndex } from './goalTimelineMarkers'

const BIRTHDAY = '2000-01-01'

function makeGoal(overrides: Partial<LifeGoal> = {}): LifeGoal {
  return {
    id: 1,
    client_uuid: 'uuid-1',
    person_id: 1,
    title: '目標',
    target_date: null,
    status: 'not_started',
    note: null,
    target_quantity: null,
    current_quantity: null,
    quantity_unit: null,
    quantity_step: null,
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('buildGoalUnitMarkers', () => {
  it('排除索引超出 totalUnits 範圍的目標，不產生無效索引', () => {
    // 用 year 粒度且刻意把 totalUnits 設得很小，讓這個目標的索引必定超界
    const totalUnits = 5
    const farFutureGoal = makeGoal({
      id: 2,
      target_date: '2100-01-01',
    })
    const index = goalUnitIndex(BIRTHDAY, farFutureGoal.target_date as string, 'year')
    expect(index).toBeGreaterThanOrEqual(totalUnits)

    const markers = buildGoalUnitMarkers([farFutureGoal], 1, BIRTHDAY, 'year', totalUnits)

    expect(markers.size).toBe(0)
    for (const key of markers.keys()) {
      expect(key).toBeGreaterThanOrEqual(0)
      expect(key).toBeLessThan(totalUnits)
    }
  })

  it('保留索引落在 [0, totalUnits) 範圍內的目標', () => {
    const totalUnits = 100
    const withinRangeGoal = makeGoal({ id: 3, target_date: '2005-01-01' })

    const markers = buildGoalUnitMarkers([withinRangeGoal], 1, BIRTHDAY, 'year', totalUnits)

    expect(markers.size).toBe(1)
  })

  it('仍排除索引為負值的目標（既有行為不變）', () => {
    const totalUnits = 100
    const beforeBirthGoal = makeGoal({ id: 4, target_date: '1990-01-01' })

    const markers = buildGoalUnitMarkers([beforeBirthGoal], 1, BIRTHDAY, 'year', totalUnits)

    expect(markers.size).toBe(0)
  })
})
