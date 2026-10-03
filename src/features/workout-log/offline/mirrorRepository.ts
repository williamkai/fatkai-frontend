/**
 * `workout_session_mirror` 表的 CRUD 包裝——本地永久鏡像。跟 body-metric/diet-log 同一套慣例，
 * 差別只在這裡每一列連同 `sets` 陣列整包讀寫（session 是不可切分的同步單位，見 offline/types.ts）。
 */
import { offlineDb } from '@/offline/storage/db'
import { createDraftDeleteHelper } from '@/offline/mirror/createDraftDeleteHelper'
import {
  createMirrorTableHelpers,
  type RevisionWriteOutcome,
} from '@/offline/mirror/createMirrorTableHelpers'
import { nextRevision } from '@/offline/mirror/mirrorRevision'

import type {
  OfflineWorkoutSessionInput,
  WorkoutSessionMirrorRecord,
  WorkoutSyncStatus,
} from './types'

/** 帶入 clientUuid 時以同一個主鍵覆寫（put），同一次建立重送不會多出第二筆草稿（L-091） */
export async function createDraft(
  input: OfflineWorkoutSessionInput,
  clientUuid: string = crypto.randomUUID(),
): Promise<WorkoutSessionMirrorRecord> {
  const record: WorkoutSessionMirrorRecord = {
    clientUuid,
    serverId: null,
    syncStatus: 'pending_create',
    localRevision: 1,
    ...input,
  }
  await offlineDb.workoutSessionMirror.put(record)
  return record
}

/** 整包覆蓋 title/note/時間/sets，比照後端 update_session 的「全量替換」語意 */
export async function updateDraft(
  clientUuid: string,
  input: OfflineWorkoutSessionInput,
): Promise<WorkoutSessionMirrorRecord | null> {
  const existing = await offlineDb.workoutSessionMirror.get(clientUuid)
  if (!existing) return null

  const updated: WorkoutSessionMirrorRecord = {
    ...existing,
    ...input,
    syncStatus: existing.serverId == null ? 'pending_create' : 'pending_update',
    localRevision: nextRevision(existing),
  }
  await offlineDb.workoutSessionMirror.put(updated)
  return updated
}

const tableHelpers = createMirrorTableHelpers<WorkoutSessionMirrorRecord, WorkoutSyncStatus>(
  offlineDb.workoutSessionMirror,
  'synced',
)

/** 線上直送更新的版本憑證與回應寫回（見 offline/mirror/onlineMutation.ts） */
export const mirrorTable = tableHelpers

export const deleteDraft = createDraftDeleteHelper<WorkoutSessionMirrorRecord, WorkoutSyncStatus>(
  offlineDb.workoutSessionMirror,
  'pending_delete',
)

export async function listMirrorRecords(): Promise<WorkoutSessionMirrorRecord[]> {
  return offlineDb.workoutSessionMirror.toArray()
}

/** 非 synced 狀態的列，供 push queue 與「待同步 N 筆」badge 使用 */
export const listPending = tableHelpers.listPending

export const removeRecord = tableHelpers.removeRecord

export const setDraftStatus = tableHelpers.setStatus

/**
 * Push 成功後：原地標成 synced，帶入伺服器權威的場次與 sets，不刪除——鏡像要永久留著。
 * 以送出當下的草稿做 compare-and-set（M-003）：等待 API 期間使用者又編輯或刪除，只帶入 serverId，
 * 保留較新的本機內容與 pending 狀態（刪除意圖維持 pending_delete），下一輪再送。
 */
export function markSyncedIfUnchanged(
  pushed: WorkoutSessionMirrorRecord,
  server: { serverId: number } & OfflineWorkoutSessionInput,
): Promise<RevisionWriteOutcome> {
  return tableHelpers.markSyncedIfRevisionUnchanged(
    pushed,
    {
      serverId: server.serverId,
      title: server.title,
      note: server.note,
      startTime: server.startTime,
      endTime: server.endTime,
      sets: server.sets,
    },
    {
      idPatch: { serverId: server.serverId },
      supersededStatus: (current) =>
        current.syncStatus === 'pending_delete' ? 'pending_delete' : 'pending_update',
    },
  )
}

/** Pull sync 用：把伺服器抓回來的一筆寫進鏡像（新增或覆蓋），一律標成 synced */
export const upsertFromServer = tableHelpers.upsertFromServer

/** Pull sync 逐筆套用用：本機有未上傳的草稿時跳過覆寫／刪除，見 createMirrorTableHelpers.ts。 */
export const applyServerItem = tableHelpers.applyServerItem

/**
 * 供 exercise-library 判斷「這筆本機未推送的自訂動作能不能直接刪除」用：動作一旦推送成功，
 * markSyncedIfUnchanged() 會把整包 sets 換成伺服器回應（exerciseClientUuid 一律變 null，改存
 * exerciseServerId），所以還留著非 null exerciseClientUuid 的場次，一定是還沒推送、
 * 真的在用這個動作。sets 是巢狀陣列沒建索引，全表掃描即可，不用為此加 Dexie schema migration。
 */
export async function isExerciseReferencedLocally(exerciseClientUuid: string): Promise<boolean> {
  const match = await offlineDb.workoutSessionMirror
    .filter((record) => record.sets.some((set) => set.exerciseClientUuid === exerciseClientUuid))
    .first()
  return match !== undefined
}

/** 本機訓練紀錄已引用過的動作伺服器 id（略過待刪除的場次），供動作庫「尚未使用過的公開」範圍判斷 */
export async function listUsedExerciseServerIds(): Promise<Set<number>> {
  const sessions = await offlineDb.workoutSessionMirror
    .filter((record) => record.syncStatus !== 'pending_delete')
    .toArray()
  const ids = new Set<number>()
  for (const session of sessions) {
    for (const set of session.sets) {
      if (set.exerciseServerId !== null) ids.add(set.exerciseServerId)
    }
  }
  return ids
}
