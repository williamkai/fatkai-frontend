/**
 * `workout_session_mirror` 表的 CRUD 包裝——本地永久鏡像。跟 body-metric/diet-log 同一套慣例，
 * 差別只在這裡每一列連同 `sets` 陣列整包讀寫（session 是不可切分的同步單位，見 offline/types.ts）。
 */
import { offlineDb } from '@/core/offline/db'

import type { OfflineWorkoutSessionInput, WorkoutSessionMirrorRecord } from './types'

export async function createDraft(
  input: OfflineWorkoutSessionInput,
): Promise<WorkoutSessionMirrorRecord> {
  const record: WorkoutSessionMirrorRecord = {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    syncStatus: 'pending_create',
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
  }
  await offlineDb.workoutSessionMirror.put(updated)
  return updated
}

export async function deleteDraft(clientUuid: string): Promise<void> {
  const existing = await offlineDb.workoutSessionMirror.get(clientUuid)
  if (!existing) return
  if (existing.serverId == null) {
    await offlineDb.workoutSessionMirror.delete(clientUuid)
    return
  }
  await offlineDb.workoutSessionMirror.put({ ...existing, syncStatus: 'pending_delete' })
}

export async function listMirrorRecords(): Promise<WorkoutSessionMirrorRecord[]> {
  return offlineDb.workoutSessionMirror.toArray()
}

/** 非 synced 狀態的列，供 push queue 與「待同步 N 筆」badge 使用 */
export async function listPending(): Promise<WorkoutSessionMirrorRecord[]> {
  return offlineDb.workoutSessionMirror.where('syncStatus').notEqual('synced').toArray()
}

export async function removeRecord(clientUuid: string): Promise<void> {
  await offlineDb.workoutSessionMirror.delete(clientUuid)
}

export async function setDraftStatus(
  clientUuid: string,
  syncStatus: WorkoutSessionMirrorRecord['syncStatus'],
): Promise<void> {
  await offlineDb.workoutSessionMirror.update(clientUuid, { syncStatus })
}

/** Push 成功後：原地標成 synced，帶入伺服器權威的場次與 sets，不刪除——鏡像要永久留著 */
export async function markSynced(
  clientUuid: string,
  server: { serverId: number } & OfflineWorkoutSessionInput,
): Promise<void> {
  await offlineDb.workoutSessionMirror.update(clientUuid, {
    serverId: server.serverId,
    title: server.title,
    note: server.note,
    startTime: server.startTime,
    endTime: server.endTime,
    sets: server.sets,
    syncStatus: 'synced',
  })
}

/** Pull sync 用：把伺服器抓回來的一筆寫進鏡像（新增或覆蓋），一律標成 synced */
export async function upsertFromServer(record: WorkoutSessionMirrorRecord): Promise<void> {
  await offlineDb.workoutSessionMirror.put(record)
}
