import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'

import { isExerciseReferencedLocally } from '@/offline/mirror/catalogReferences'
import { offlineDb } from '@/offline/storage/db'
import {
  createDraft,
  deleteDraft,
  listMirrorRecords,
  listPending,
  markSyncedIfUnchanged,
  removeRecord,
  setDraftStatus,
  updateDraft,
  upsertFromServer,
} from './mirrorRepository'
import type { OfflineWorkoutSessionInput, WorkoutSessionMirrorRecord } from './types'

const INPUT: OfflineWorkoutSessionInput = {
  title: '腿部訓練',
  note: null,
  startTime: '2026-07-25T04:00:00Z',
  endTime: '2026-07-25T05:00:00Z',
  sets: [
    {
      exerciseServerId: 3,
      exerciseClientUuid: null,
      exerciseName: '深蹲',
      exercisePart: '腿',
      weight: 60,
      reps: 8,
      rpe: 8,
      restSeconds: 90,
    },
  ],
}

function serverRow(
  overrides: Partial<WorkoutSessionMirrorRecord> = {},
): WorkoutSessionMirrorRecord {
  return {
    clientUuid: 'server-c1',
    serverId: 42,
    title: '背部訓練',
    note: null,
    startTime: '2026-07-20T04:00:00Z',
    endTime: '2026-07-20T05:00:00Z',
    sets: [],
    syncStatus: 'synced',
    ...overrides,
  }
}

describe('workout-log mirrorRepository', () => {
  beforeEach(async () => {
    await offlineDb.workoutSessionMirror.clear()
  })

  it('createDraft 產生 clientUuid、pending_create 狀態，寫入鏡像', async () => {
    const draft = await createDraft(INPUT)

    expect(draft.clientUuid).toBeTruthy()
    expect(draft.serverId).toBeNull()
    expect(draft.syncStatus).toBe('pending_create')

    const stored = await offlineDb.workoutSessionMirror.get(draft.clientUuid)
    expect(stored).toEqual(draft)
  })

  it('updateDraft 對從未同步的草稿：原地覆寫並維持 pending_create', async () => {
    const draft = await createDraft(INPUT)

    const updated = await updateDraft(draft.clientUuid, { ...INPUT, title: '修改後標題' })

    expect(updated?.title).toBe('修改後標題')
    expect(updated?.syncStatus).toBe('pending_create')
    expect(await listMirrorRecords()).toHaveLength(1)
  })

  it('updateDraft 對已有 serverId 的列：改為 pending_update，整包覆蓋 sets', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1' }))

    const updated = await updateDraft('c-1', INPUT)

    expect(updated?.syncStatus).toBe('pending_update')
    expect(updated?.serverId).toBe(42)
    expect(updated?.sets).toEqual(INPUT.sets)
  })

  it('updateDraft 找不到該 clientUuid 時回傳 null', async () => {
    const updated = await updateDraft('missing', INPUT)
    expect(updated).toBeNull()
  })

  it('deleteDraft 對從未同步的草稿直接刪除', async () => {
    const draft = await createDraft(INPUT)

    await deleteDraft(draft.clientUuid)

    expect(await listMirrorRecords()).toHaveLength(0)
  })

  it('deleteDraft 對已有 serverId 的列改為 pending_delete，保留列', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1' }))

    await deleteDraft('c-1')

    const stored = await offlineDb.workoutSessionMirror.get('c-1')
    expect(stored?.syncStatus).toBe('pending_delete')
  })

  it('deleteDraft 對不存在的 clientUuid 為 no-op 並回傳 false（呼叫端不可當成已排入刪除）', async () => {
    await expect(deleteDraft('missing')).resolves.toBe(false)
  })

  it('M-003：建立、編輯、刪除各使 localRevision +1；推送期間又被編輯時只帶入 serverId，保留較新的 sets', async () => {
    const draft = await createDraft(INPUT)
    expect(draft.localRevision).toBe(1)
    const edited = await updateDraft(draft.clientUuid, { ...INPUT, title: '推送中的新標題' })
    expect(edited?.localRevision).toBe(2)

    const outcome = await markSyncedIfUnchanged(draft, {
      serverId: 88,
      title: '舊標題的伺服器版本',
      note: null,
      startTime: INPUT.startTime,
      endTime: INPUT.endTime,
      sets: [],
    })

    expect(outcome).toBe('superseded')
    expect(await offlineDb.workoutSessionMirror.get(draft.clientUuid)).toMatchObject({
      serverId: 88,
      title: '推送中的新標題',
      syncStatus: 'pending_update',
    })
    await deleteDraft(draft.clientUuid)
    expect((await offlineDb.workoutSessionMirror.get(draft.clientUuid))?.localRevision).toBe(3)
  })

  it('markSynced 原地把草稿標成 synced，帶入伺服器權威的場次與 sets，不刪除該列', async () => {
    const draft = await createDraft(INPUT)

    await markSyncedIfUnchanged(draft, {
      serverId: 99,
      title: '伺服器標題',
      note: '伺服器備註',
      startTime: '2026-07-25T04:00:00Z',
      endTime: '2026-07-25T05:00:00Z',
      sets: [],
    })

    const stored = await offlineDb.workoutSessionMirror.get(draft.clientUuid)
    expect(stored?.syncStatus).toBe('synced')
    expect(stored?.serverId).toBe(99)
    expect(stored?.title).toBe('伺服器標題')
    expect(await listMirrorRecords()).toHaveLength(1)
  })

  it('upsertFromServer 用 clientUuid 覆蓋既有列（新增或更新皆可）', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1', title: '第一版' }))
    await upsertFromServer(serverRow({ clientUuid: 'c-1', title: '第二版' }))

    const records = await listMirrorRecords()
    expect(records).toHaveLength(1)
    expect(records[0]?.title).toBe('第二版')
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
    expect((await offlineDb.workoutSessionMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')

    await removeRecord(draft.clientUuid)
    expect(await offlineDb.workoutSessionMirror.get(draft.clientUuid)).toBeUndefined()
  })

  describe('isExerciseReferencedLocally', () => {
    const setWithExercise = (exerciseClientUuid: string | null) => [
      {
        exerciseServerId: exerciseClientUuid ? null : 3,
        exerciseClientUuid,
        exerciseName: '深蹲',
        exercisePart: '腿',
        weight: 60,
        reps: 8,
        rpe: 8,
        restSeconds: 90,
      },
    ]

    it('有場次的某一組 exerciseClientUuid 指向該動作時回傳 true', async () => {
      await upsertFromServer(
        serverRow({ clientUuid: 'session-1', sets: setWithExercise('exercise-draft-1') }),
      )

      expect(await isExerciseReferencedLocally('exercise-draft-1')).toBe(true)
    })

    it('沒有任何場次的 sets 引用該動作時回傳 false', async () => {
      await upsertFromServer(serverRow({ clientUuid: 'session-1', sets: setWithExercise(null) }))

      expect(await isExerciseReferencedLocally('exercise-draft-1')).toBe(false)
    })

    it('動作推送成功後 markSyncedIfUnchanged 會把整包 sets 換成伺服器回應（exerciseClientUuid 一律 null），之後不再視為被引用', async () => {
      const draft = await createDraft({
        ...INPUT,
        sets: setWithExercise('exercise-draft-1'),
      })
      expect(await isExerciseReferencedLocally('exercise-draft-1')).toBe(true)

      await markSyncedIfUnchanged(draft, {
        serverId: 99,
        title: '伺服器標題',
        note: null,
        startTime: '2026-07-25T04:00:00Z',
        endTime: '2026-07-25T05:00:00Z',
        sets: [
          {
            exerciseServerId: 3,
            exerciseClientUuid: null,
            exerciseName: '深蹲',
            exercisePart: '腿',
            weight: 60,
            reps: 8,
            rpe: 8,
            restSeconds: 90,
          },
        ],
      })

      expect(await isExerciseReferencedLocally('exercise-draft-1')).toBe(false)
    })
  })
})
