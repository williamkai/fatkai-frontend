/**
 * `body_metric_mirror` 表的 CRUD 包裝——本地永久鏡像（`docs/local-mirror-sync-design.md`），
 * 不是只存待同步草稿。從未同步過（`serverId === null`）的列，編輯／刪除一律直接原地覆寫或刪除，
 * 絕不呼叫 API；已經在鏡像裡的列（Pull sync 抓回來的、或先前已同步過的）一律「原地標記」為
 * `pending_update`/`pending_delete`，同一個 `clientUuid` 全程不變——身分穩定是統一用 `clientUuid`
 * 當主鍵的重點，編輯／刪除都不該另外生一個新的 `clientUuid` 包裝列。
 */
import type { ProfileSnapshotRecord } from '@/core/offline/db'
import { offlineDb } from '@/core/offline/db'

import { calculateOfflineBmr } from './bmrCalculator'
import type { BodyMetricMirrorRecord, OfflineBodyMetricInput } from './types'

function computeBmrFields(
  input: OfflineBodyMetricInput,
  profile: ProfileSnapshotRecord | null,
): Pick<BodyMetricMirrorRecord, 'bmr' | 'tdee' | 'targetCalories'> {
  const { bmr, tdee, targetCalories } = calculateOfflineBmr({
    weight: input.weight,
    height: input.height,
    activityLevel: input.activityLevel,
    recordDate: input.recordDate,
    gender: profile?.gender ?? null,
    birthday: profile?.birthday ?? null,
    calorieOffset: profile?.calorieOffset ?? null,
  })
  return { bmr, tdee, targetCalories }
}

export async function createDraft(
  input: OfflineBodyMetricInput,
  profile: ProfileSnapshotRecord | null,
): Promise<BodyMetricMirrorRecord> {
  const record: BodyMetricMirrorRecord = {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    recordDate: input.recordDate,
    weight: input.weight,
    height: input.height,
    bodyFat: input.bodyFat,
    activityLevel: input.activityLevel,
    goalType: null,
    calorieOffset: null,
    syncStatus: 'pending_create',
    ...computeBmrFields(input, profile),
  }
  await offlineDb.bodyMetricMirror.put(record)
  return record
}

/** 編輯一律視為「使用者已修正」，清掉 conflict/blocked，回到待送出狀態重新嘗試 */
export async function updateDraft(
  clientUuid: string,
  input: OfflineBodyMetricInput,
  profile: ProfileSnapshotRecord | null,
): Promise<BodyMetricMirrorRecord | null> {
  const existing = await offlineDb.bodyMetricMirror.get(clientUuid)
  if (!existing) return null

  const updated: BodyMetricMirrorRecord = {
    ...existing,
    recordDate: input.recordDate,
    weight: input.weight,
    height: input.height,
    bodyFat: input.bodyFat,
    activityLevel: input.activityLevel,
    syncStatus: existing.serverId == null ? 'pending_create' : 'pending_update',
    ...computeBmrFields(input, profile),
  }
  await offlineDb.bodyMetricMirror.put(updated)
  return updated
}

export async function deleteDraft(clientUuid: string): Promise<void> {
  const existing = await offlineDb.bodyMetricMirror.get(clientUuid)
  if (!existing) return
  if (existing.serverId == null) {
    await offlineDb.bodyMetricMirror.delete(clientUuid)
    return
  }
  await offlineDb.bodyMetricMirror.put({ ...existing, syncStatus: 'pending_delete' })
}

export async function listMirrorRecords(): Promise<BodyMetricMirrorRecord[]> {
  return offlineDb.bodyMetricMirror.toArray()
}

/** 非 synced 狀態的列（pending_create/update/delete、conflict、blocked），供 push queue 與「待同步 N 筆」badge 使用 */
export async function listPending(): Promise<BodyMetricMirrorRecord[]> {
  return offlineDb.bodyMetricMirror.where('syncStatus').notEqual('synced').toArray()
}

export async function removeRecord(clientUuid: string): Promise<void> {
  await offlineDb.bodyMetricMirror.delete(clientUuid)
}

export async function setDraftStatus(
  clientUuid: string,
  syncStatus: BodyMetricMirrorRecord['syncStatus'],
): Promise<void> {
  await offlineDb.bodyMetricMirror.update(clientUuid, { syncStatus })
}

/** Push 成功後：原地把這筆標成 synced，帶入伺服器權威值，不刪除——鏡像要永久留著 */
export async function markSynced(
  clientUuid: string,
  server: {
    serverId: number
    bmr: number | null
    tdee: number | null
    targetCalories: number | null
    goalType: BodyMetricMirrorRecord['goalType']
    calorieOffset: number | null
  },
): Promise<void> {
  await offlineDb.bodyMetricMirror.update(clientUuid, {
    serverId: server.serverId,
    bmr: server.bmr,
    tdee: server.tdee,
    targetCalories: server.targetCalories,
    goalType: server.goalType,
    calorieOffset: server.calorieOffset,
    syncStatus: 'synced',
  })
}

/** Pull sync 用：把伺服器抓回來的一筆寫進鏡像（新增或覆蓋），一律標成 synced。 */
export async function upsertFromServer(record: BodyMetricMirrorRecord): Promise<void> {
  await offlineDb.bodyMetricMirror.put(record)
}
