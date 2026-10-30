import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'

import { ActivityLevel } from '@/features/body-metric/types'
import { offlineDb } from '@/offline/storage/db'
import {
  createDraft,
  deleteDraft,
  listPending,
  markSyncedIfUnchanged,
  removeRecord,
  setDraftStatus,
  updateDraft,
  upsertFromServer,
} from './mirrorRepository'
import type { BodyMetricMirrorRecord, OfflineBodyMetricInput } from './types'

const INPUT: OfflineBodyMetricInput = {
  recordDate: '2026-07-31',
  weight: 70,
  height: 175,
  bodyFat: 18,
  activityLevel: ActivityLevel.MODERATE,
}

const PROFILE = {
  userUuid: 'u-1',
  gender: 'M' as const,
  birthday: '1994-08-20',
  goalType: 'cut',
  calorieOffset: -500,
  proteinRatio: 20,
  fatRatio: 30,
  carbsRatio: 50,
  targetWeightKg: 70,
  nickname: null,
  purpose: null,
}

function serverRow(overrides: Partial<BodyMetricMirrorRecord> = {}): BodyMetricMirrorRecord {
  return {
    clientUuid: 'server-c1',
    serverId: 42,
    recordDate: '2026-07-20',
    weight: 68,
    height: 170,
    bodyFat: null,
    activityLevel: ActivityLevel.LIGHT,
    bmr: 1500,
    tdee: 2000,
    targetCalories: 1800,
    goalType: 'maintain',
    calorieOffset: 0,
    syncStatus: 'synced',
    ...overrides,
  }
}

describe('mirrorRepository', () => {
  it('回應遺失降級時沿用線上建立的 clientUuid', async () => {
    const id = '7fe45f31-bd88-4f10-a122-52ba8c9d97a2'
    const draft = await createDraft(INPUT, PROFILE, id)
    expect(draft.clientUuid).toBe(id)
    expect((await offlineDb.bodyMetricMirror.get(id))?.syncStatus).toBe('pending_create')
  })

  beforeEach(async () => {
    await offlineDb.bodyMetricMirror.clear()
  })

  it('createDraft 產生 clientUuid、pending_create 狀態並算好本機 bmr/tdee', async () => {
    const draft = await createDraft(INPUT, PROFILE)

    expect(draft.clientUuid).toBeTruthy()
    expect(draft.serverId).toBeNull()
    expect(draft.syncStatus).toBe('pending_create')
    expect(draft.bmr).not.toBeNull()

    const stored = await offlineDb.bodyMetricMirror.get(draft.clientUuid)
    expect(stored).toEqual(draft)
  })

  it('updateDraft 對從未同步的草稿：原地覆寫並維持 pending_create', async () => {
    const draft = await createDraft(INPUT, PROFILE)

    const updated = await updateDraft(draft.clientUuid, { ...INPUT, weight: 68 }, PROFILE)

    expect(updated?.weight).toBe(68)
    expect(updated?.syncStatus).toBe('pending_create')
    expect(await offlineDb.bodyMetricMirror.toArray()).toHaveLength(1)
  })

  it('updateDraft 對已有 serverId 的列：改為 pending_update，且保留原本的 goalType/calorieOffset', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1' }))

    const updated = await updateDraft('c-1', { ...INPUT, weight: 71 }, PROFILE)

    expect(updated?.syncStatus).toBe('pending_update')
    expect(updated?.serverId).toBe(42)
    expect(updated?.goalType).toBe('maintain')
    expect(updated?.calorieOffset).toBe(0)
  })

  it('updateDraft 以該列自己的 calorieOffset 快照重算 targetCalories，不用目前 profile 的 offset', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1', goalType: 'maintain', calorieOffset: 0 }))

    const updated = await updateDraft('c-1', INPUT, PROFILE) // PROFILE.calorieOffset = -500

    expect(updated?.calorieOffset).toBe(0)
    expect(updated?.targetCalories).toBe(Math.round(updated?.tdee ?? 0))
  })

  it('updateDraft 列上沒有 calorieOffset 快照時退回目前 profile', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-2', goalType: null, calorieOffset: null }))

    const updated = await updateDraft('c-2', INPUT, PROFILE)

    expect(updated?.targetCalories).toBe(
      Math.max(Math.round((updated?.tdee ?? 0) - 500), updated?.bmr ?? 0),
    )
  })

  it('deleteDraft 對從未同步的草稿直接刪除', async () => {
    const draft = await createDraft(INPUT, PROFILE)

    await deleteDraft(draft.clientUuid)

    expect(await offlineDb.bodyMetricMirror.toArray()).toHaveLength(0)
  })

  it('deleteDraft 對已有 serverId 的列改為 pending_delete，保留列', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1' }))

    await deleteDraft('c-1')

    const stored = await offlineDb.bodyMetricMirror.get('c-1')
    expect(stored?.syncStatus).toBe('pending_delete')
  })

  it('建立、編輯、刪除各使 localRevision +1；推送期間又被編輯時 markSyncedIfUnchanged 只帶入 serverId', async () => {
    const draft = await createDraft(INPUT, PROFILE)
    expect(draft.localRevision).toBe(1)

    const edited = await updateDraft(draft.clientUuid, { ...INPUT, weight: 66 }, PROFILE)
    expect(edited?.localRevision).toBe(2)

    const outcome = await markSyncedIfUnchanged(draft, {
      serverId: 77,
      weight: 70,
      height: 175,
      bodyFat: 18,
      activityLevel: ActivityLevel.MODERATE,
      bmr: 1650,
      tdee: 2500,
      targetCalories: 2000,
      goalType: 'cut',
      calorieOffset: -300,
    })

    expect(outcome).toBe('superseded')
    expect(await offlineDb.bodyMetricMirror.get(draft.clientUuid)).toMatchObject({
      serverId: 77,
      weight: 66,
      syncStatus: 'pending_update',
      localRevision: 2,
    })
    await deleteDraft(draft.clientUuid)
    expect((await offlineDb.bodyMetricMirror.get(draft.clientUuid))?.localRevision).toBe(3)
  })

  it('markSynced 原地把草稿標成 synced 並帶入伺服器權威值，不刪除該列', async () => {
    const draft = await createDraft(INPUT, PROFILE)

    await markSyncedIfUnchanged(draft, {
      serverId: 99,
      weight: 70,
      height: 175,
      bodyFat: 18,
      activityLevel: ActivityLevel.MODERATE,
      bmr: 1650,
      tdee: 2500,
      targetCalories: 2000,
      goalType: 'cut',
      calorieOffset: -300,
    })

    const stored = await offlineDb.bodyMetricMirror.get(draft.clientUuid)
    expect(stored?.syncStatus).toBe('synced')
    expect(stored?.serverId).toBe(99)
    expect(stored?.goalType).toBe('cut')
    expect(await offlineDb.bodyMetricMirror.toArray()).toHaveLength(1)
  })

  it('upsertFromServer 用 clientUuid 覆蓋既有列（新增或更新皆可）', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1', weight: 68 }))
    await upsertFromServer(serverRow({ clientUuid: 'c-1', weight: 69 }))

    const records = await offlineDb.bodyMetricMirror.toArray()
    expect(records).toHaveLength(1)
    expect(records[0]?.weight).toBe(69)
  })

  it('listPending 只回傳非 synced 狀態的列', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-synced' }))
    const draft = await createDraft(INPUT, PROFILE)

    const pending = await listPending()

    expect(pending.map((r) => r.clientUuid)).toEqual([draft.clientUuid])
  })

  it('setDraftStatus／removeRecord 可個別更新狀態與移除', async () => {
    const draft = await createDraft(INPUT, PROFILE)

    await setDraftStatus(draft.clientUuid, 'blocked')
    expect((await offlineDb.bodyMetricMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')

    await removeRecord(draft.clientUuid)
    expect(await offlineDb.bodyMetricMirror.get(draft.clientUuid)).toBeUndefined()
  })
})
