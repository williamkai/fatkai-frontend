import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'

import { isFoodReferencedLocally } from '@/offline/mirror/catalogReferences'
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
import type { DietLogMirrorRecord, OfflineDietLogInput } from './types'

const INPUT: OfflineDietLogInput = {
  recordAt: '2026-07-25T04:00:00Z',
  mealType: 'breakfast',
  servingCount: 1,
  foodServerId: 3,
  foodClientUuid: null,
  snapshotFoodName: '雞胸肉',
  snapshotBrand: null,
  snapshotUnit: '份',
  loggedCalories: 165,
  loggedProtein: 31,
  loggedFat: 3.6,
  loggedCarbs: 0,
  loggedSodium: 74,
}

function serverRow(overrides: Partial<DietLogMirrorRecord> = {}): DietLogMirrorRecord {
  return {
    clientUuid: 'server-c1',
    serverId: 42,
    recordAt: '2026-07-20T04:00:00Z',
    mealType: 'lunch',
    servingCount: 2,
    foodServerId: 5,
    foodClientUuid: null,
    snapshotFoodName: '地瓜',
    snapshotBrand: null,
    snapshotUnit: '份',
    loggedCalories: 200,
    loggedProtein: 4,
    loggedFat: 0.4,
    loggedCarbs: 48,
    loggedSodium: 12,
    syncStatus: 'synced',
    ...overrides,
  }
}

describe('diet-log mirrorRepository', () => {
  beforeEach(async () => {
    await offlineDb.dietLogMirror.clear()
  })

  it('createDraft 產生 clientUuid、pending_create 狀態，寫入鏡像', async () => {
    const draft = await createDraft(INPUT)

    expect(draft.clientUuid).toBeTruthy()
    expect(draft.serverId).toBeNull()
    expect(draft.syncStatus).toBe('pending_create')

    const stored = await offlineDb.dietLogMirror.get(draft.clientUuid)
    expect(stored).toEqual(draft)
  })

  it('updateDraft 對從未同步的草稿：原地覆寫並維持 pending_create', async () => {
    const draft = await createDraft(INPUT)

    const updated = await updateDraft(draft.clientUuid, {
      recordAt: INPUT.recordAt,
      mealType: 'dinner',
      servingCount: 2,
    })

    expect(updated?.mealType).toBe('dinner')
    expect(updated?.servingCount).toBe(2)
    expect(updated?.syncStatus).toBe('pending_create')
    expect(await offlineDb.dietLogMirror.toArray()).toHaveLength(1)
  })

  it('updateDraft 對已有 serverId 的列：改為 pending_update，未帶營養素覆寫時沿用既有值', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1' }))

    const updated = await updateDraft('c-1', {
      recordAt: '2026-07-21T04:00:00Z',
      mealType: 'snack',
      servingCount: 3,
    })

    expect(updated?.syncStatus).toBe('pending_update')
    expect(updated?.serverId).toBe(42)
    expect(updated?.servingCount).toBe(3)
    expect(updated?.loggedCalories).toBe(200) // 沒帶覆寫值，沿用既有快照
  })

  it('updateDraft 有帶營養素覆寫值時採用新值（供 serving_count 變動時重算使用）', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1' }))

    const updated = await updateDraft('c-1', {
      recordAt: '2026-07-21T04:00:00Z',
      mealType: 'lunch',
      servingCount: 4,
      loggedCalories: 400,
      loggedProtein: 8,
    })

    expect(updated?.loggedCalories).toBe(400)
    expect(updated?.loggedProtein).toBe(8)
    expect(updated?.loggedFat).toBe(0.4) // 沒帶覆寫的欄位沿用既有值
  })

  it('updateDraft 找不到該 clientUuid 時回傳 null', async () => {
    const updated = await updateDraft('missing', {
      recordAt: INPUT.recordAt,
      mealType: 'breakfast',
      servingCount: 1,
    })
    expect(updated).toBeNull()
  })

  it('deleteDraft 對從未同步的草稿直接刪除', async () => {
    const draft = await createDraft(INPUT)

    await deleteDraft(draft.clientUuid)

    expect(await offlineDb.dietLogMirror.toArray()).toHaveLength(0)
  })

  it('deleteDraft 對已有 serverId 的列改為 pending_delete，保留列', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1' }))

    await deleteDraft('c-1')

    const stored = await offlineDb.dietLogMirror.get('c-1')
    expect(stored?.syncStatus).toBe('pending_delete')
  })

  it('deleteDraft 對不存在的 clientUuid 為 no-op 並回傳 false（呼叫端不可當成已排入刪除）', async () => {
    await expect(deleteDraft('missing')).resolves.toBe(false)
  })

  it('M-003：建立、編輯、刪除各使 localRevision +1；推送期間又被編輯時只帶入身分欄位，保留較新的份數', async () => {
    const draft = await createDraft({
      ...INPUT,
      foodServerId: null,
      foodClientUuid: 'food-draft-2',
    })
    expect(draft.localRevision).toBe(1)
    const edited = await updateDraft(draft.clientUuid, {
      recordAt: INPUT.recordAt,
      mealType: INPUT.mealType,
      servingCount: 5,
    })
    expect(edited?.localRevision).toBe(2)

    const outcome = await markSyncedIfUnchanged(draft, {
      serverId: 70,
      foodServerId: 3,
      snapshotFoodName: '雞胸肉',
      snapshotBrand: null,
      snapshotUnit: '份',
      loggedCalories: 165,
      loggedProtein: 31,
      loggedFat: 3.6,
      loggedCarbs: 0,
      loggedSodium: 74,
    })

    expect(outcome).toBe('superseded')
    expect(await offlineDb.dietLogMirror.get(draft.clientUuid)).toMatchObject({
      serverId: 70,
      foodServerId: 3,
      foodClientUuid: null,
      servingCount: 5,
      syncStatus: 'pending_update',
    })
    await deleteDraft(draft.clientUuid)
    expect((await offlineDb.dietLogMirror.get(draft.clientUuid))?.localRevision).toBe(3)
  })

  it('markSynced 原地把草稿標成 synced，帶入伺服器權威快照與營養素，不刪除該列', async () => {
    const draft = await createDraft(INPUT)

    await markSyncedIfUnchanged(draft, {
      serverId: 99,
      foodServerId: 3,
      snapshotFoodName: '雞胸肉（伺服器版本）',
      snapshotBrand: '測試品牌',
      snapshotUnit: '份',
      loggedCalories: 170,
      loggedProtein: 32,
      loggedFat: 3.8,
      loggedCarbs: 0,
      loggedSodium: 75,
    })

    const stored = await offlineDb.dietLogMirror.get(draft.clientUuid)
    expect(stored?.syncStatus).toBe('synced')
    expect(stored?.serverId).toBe(99)
    expect(stored?.snapshotFoodName).toBe('雞胸肉（伺服器版本）')
    expect(stored?.foodClientUuid).toBeNull()
    expect(await offlineDb.dietLogMirror.toArray()).toHaveLength(1)
  })

  it('upsertFromServer 用 clientUuid 覆蓋既有列（新增或更新皆可）', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1', servingCount: 1 }))
    await upsertFromServer(serverRow({ clientUuid: 'c-1', servingCount: 2 }))

    const records = await offlineDb.dietLogMirror.toArray()
    expect(records).toHaveLength(1)
    expect(records[0]?.servingCount).toBe(2)
  })

  it('listPending 只回傳非 synced 狀態的列', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-synced' }))
    const draft = await createDraft(INPUT)

    const pending = await listPending()

    expect(pending.map((r) => r.clientUuid)).toEqual([draft.clientUuid])
  })

  it('setDraftStatus／removeRecord 可個別更新狀態與移除', async () => {
    const draft = await createDraft(INPUT)

    await setDraftStatus(draft.clientUuid, 'blocked')
    expect((await offlineDb.dietLogMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')

    await removeRecord(draft.clientUuid)
    expect(await offlineDb.dietLogMirror.get(draft.clientUuid)).toBeUndefined()
  })

  describe('isFoodReferencedLocally', () => {
    it('有飲食紀錄的 foodClientUuid 指向該食物時回傳 true', async () => {
      await upsertFromServer(
        serverRow({ clientUuid: 'log-1', foodServerId: null, foodClientUuid: 'food-draft-1' }),
      )

      expect(await isFoodReferencedLocally('food-draft-1')).toBe(true)
    })

    it('沒有任何飲食紀錄引用該食物時回傳 false', async () => {
      await upsertFromServer(serverRow({ clientUuid: 'log-1', foodClientUuid: null }))

      expect(await isFoodReferencedLocally('food-draft-1')).toBe(false)
    })

    it('食物推送成功後 foodClientUuid 會被 markSynced 清成 null，之後不再視為被引用', async () => {
      const draft = await createDraft({
        ...INPUT,
        foodServerId: null,
        foodClientUuid: 'food-draft-1',
      })
      expect(await isFoodReferencedLocally('food-draft-1')).toBe(true)

      await markSyncedIfUnchanged(draft, {
        serverId: 99,
        foodServerId: 3,
        snapshotFoodName: '雞胸肉',
        snapshotBrand: null,
        snapshotUnit: '份',
        loggedCalories: 165,
        loggedProtein: 31,
        loggedFat: 3.6,
        loggedCarbs: 0,
        loggedSodium: 74,
      })

      expect(await isFoodReferencedLocally('food-draft-1')).toBe(false)
    })
  })
})
