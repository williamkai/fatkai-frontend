import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'

import type {
  BodyMetricMirrorRecord,
  BodyMetricSyncStatus,
} from '@/features/body-metric/offline/types'
import { offlineDb } from '@/offline/storage/db'
import { createMirrorTableHelpers } from './createMirrorTableHelpers'
import { applyOnlineResponse, beginOnlineMutation } from './onlineMutation'

const table = createMirrorTableHelpers<BodyMetricMirrorRecord, BodyMetricSyncStatus>(
  offlineDb.bodyMetricMirror,
  'synced',
)

function row(overrides: Partial<BodyMetricMirrorRecord> = {}): BodyMetricMirrorRecord {
  return {
    clientUuid: 'c-1',
    serverId: 9,
    recordDate: '2026-07-01',
    weight: 70,
    height: null,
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

describe('onlineMutation', () => {
  beforeEach(async () => {
    await offlineDb.bodyMetricMirror.clear()
  })

  it('沒有 clientUuid 或這一列不在鏡像：beginOnlineMutation 回 null，回應退回一般寫入', async () => {
    expect(await beginOnlineMutation(table, null)).toBeNull()
    expect(await beginOnlineMutation(table, 'missing')).toBeNull()

    await expect(applyOnlineResponse(table, null, row({ weight: 68 }))).resolves.toBe(true)

    expect((await offlineDb.bodyMetricMirror.get('c-1'))?.weight).toBe(68)
  })

  it('憑證仍是最新：寫入回應並回傳 true；憑證過期或列被刪除：不寫入並回傳 false', async () => {
    await offlineDb.bodyMetricMirror.put(row())
    const stale = await beginOnlineMutation(table, 'c-1')
    const current = await beginOnlineMutation(table, 'c-1')

    expect(await applyOnlineResponse(table, stale, row({ weight: 60 }))).toBe(false)
    expect(await applyOnlineResponse(table, current, row({ weight: 65 }))).toBe(true)
    expect((await offlineDb.bodyMetricMirror.get('c-1'))?.weight).toBe(65)

    const beforeDelete = await beginOnlineMutation(table, 'c-1')
    await table.removeRecord('c-1')
    expect(await applyOnlineResponse(table, beforeDelete, row({ weight: 99 }))).toBe(false)
    expect(await offlineDb.bodyMetricMirror.get('c-1')).toBeUndefined()
  })
})
