import { describe, expect, it } from 'vitest'

import { dedupeBodyMetricByDate } from './dedupeByDate'
import type { BodyMetricMirrorRecord } from './types'

function row(overrides: Partial<BodyMetricMirrorRecord> = {}): BodyMetricMirrorRecord {
  return {
    clientUuid: 'c-1',
    serverId: 42,
    recordDate: '2026-07-20',
    weight: 68,
    height: 170,
    bodyFat: null,
    activityLevel: null,
    bmr: null,
    tdee: null,
    targetCalories: null,
    goalType: null,
    calorieOffset: null,
    syncStatus: 'synced',
    ...overrides,
  }
}

describe('dedupeBodyMetricByDate', () => {
  it('排除 pending_delete 並依日期升冪回傳，不改動輸入順序；空輸入回傳空陣列', () => {
    const later = row({ clientUuid: 'later', recordDate: '2026-07-22' })
    const deleted = row({ clientUuid: 'deleted', syncStatus: 'pending_delete' })
    const earlier = row({ clientUuid: 'earlier', recordDate: '2026-07-21' })
    const records = [later, deleted, earlier]

    expect(dedupeBodyMetricByDate(records)).toEqual([earlier, later])
    expect(records).toEqual([later, deleted, earlier])
    expect(dedupeBodyMetricByDate([])).toEqual([])
  })

  it('同日優先保留已有 serverId 的紀錄，不受輸入順序或本機較大 revision 影響', () => {
    const firstServer = row({ clientUuid: 'server-1', localRevision: 1 })
    const secondServer = row({
      clientUuid: 'server-2',
      recordDate: '2026-07-21',
      localRevision: 1,
    })
    const local = row({
      clientUuid: 'local-1',
      serverId: null,
      localRevision: 99,
      syncStatus: 'conflict',
    })

    expect(
      dedupeBodyMetricByDate([
        local,
        firstServer,
        secondServer,
        { ...local, clientUuid: 'local-2', recordDate: secondServer.recordDate },
      ]),
    ).toEqual([firstServer, secondServer])
  })

  it('相同 serverId 有無狀態時比較 revision，缺值視為 0，相同或較舊版本保留先出現者', () => {
    const legacy = row({ clientUuid: 'legacy' })
    const newer = row({ clientUuid: 'newer', localRevision: 1 })
    const equal = row({ clientUuid: 'equal', localRevision: 1 })
    const local = row({
      clientUuid: 'local',
      recordDate: '2026-07-21',
      serverId: null,
      localRevision: 3,
      syncStatus: 'pending_create',
    })

    expect(
      dedupeBodyMetricByDate([
        legacy,
        newer,
        { ...legacy, clientUuid: 'legacy-later' },
        equal,
        { ...local, clientUuid: 'local-older', localRevision: 1 },
        local,
        { ...local, clientUuid: 'local-stale', localRevision: 2 },
      ]),
    ).toEqual([newer, local])
  })
})
