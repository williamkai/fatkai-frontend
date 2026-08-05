/**
 * `diet_log_mirror` 表的 CRUD 包裝——本地永久鏡像，同 body-metric 的 mirrorRepository 設計：
 * 從未同步過（`serverId === null`）的列，編輯／刪除一律直接原地覆寫或刪除，絕不呼叫 API；
 * 已經在鏡像裡的列一律「原地標記」為 `pending_update`/`pending_delete`，`clientUuid` 全程不變。
 */
import { offlineDb } from '@/core/offline/db'

import type { DietLogMirrorRecord, OfflineDietLogInput } from './types'

export async function createDraft(input: OfflineDietLogInput): Promise<DietLogMirrorRecord> {
  const record: DietLogMirrorRecord = {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    syncStatus: 'pending_create',
    ...input,
  }
  await offlineDb.dietLogMirror.put(record)
  return record
}

export async function updateDraft(
  clientUuid: string,
  input: Pick<OfflineDietLogInput, 'recordAt' | 'mealType' | 'servingCount'> &
    Partial<
      Pick<
        OfflineDietLogInput,
        'loggedCalories' | 'loggedProtein' | 'loggedFat' | 'loggedCarbs' | 'loggedSodium'
      >
    >,
): Promise<DietLogMirrorRecord | null> {
  const existing = await offlineDb.dietLogMirror.get(clientUuid)
  if (!existing) return null

  const updated: DietLogMirrorRecord = {
    ...existing,
    recordAt: input.recordAt,
    mealType: input.mealType,
    servingCount: input.servingCount,
    loggedCalories: input.loggedCalories ?? existing.loggedCalories,
    loggedProtein: input.loggedProtein ?? existing.loggedProtein,
    loggedFat: input.loggedFat ?? existing.loggedFat,
    loggedCarbs: input.loggedCarbs ?? existing.loggedCarbs,
    loggedSodium: input.loggedSodium ?? existing.loggedSodium,
    syncStatus: existing.serverId == null ? 'pending_create' : 'pending_update',
  }
  await offlineDb.dietLogMirror.put(updated)
  return updated
}

export async function deleteDraft(clientUuid: string): Promise<void> {
  const existing = await offlineDb.dietLogMirror.get(clientUuid)
  if (!existing) return
  if (existing.serverId == null) {
    await offlineDb.dietLogMirror.delete(clientUuid)
    return
  }
  await offlineDb.dietLogMirror.put({ ...existing, syncStatus: 'pending_delete' })
}

export async function listMirrorRecords(): Promise<DietLogMirrorRecord[]> {
  return offlineDb.dietLogMirror.toArray()
}

/** 非 synced 狀態的列，供 push queue 與「待同步 N 筆」badge 使用 */
export async function listPending(): Promise<DietLogMirrorRecord[]> {
  return offlineDb.dietLogMirror.where('syncStatus').notEqual('synced').toArray()
}

export async function removeRecord(clientUuid: string): Promise<void> {
  await offlineDb.dietLogMirror.delete(clientUuid)
}

export async function setDraftStatus(
  clientUuid: string,
  syncStatus: DietLogMirrorRecord['syncStatus'],
): Promise<void> {
  await offlineDb.dietLogMirror.update(clientUuid, { syncStatus })
}

/** Push 成功後：原地標成 synced，帶入伺服器權威的快照/營養素值，不刪除——鏡像要永久留著 */
export async function markSynced(
  clientUuid: string,
  server: {
    serverId: number
    foodServerId: number | null
    snapshotFoodName: string
    snapshotBrand: string | null
    snapshotUnit: string | null
    loggedCalories: number
    loggedProtein: number
    loggedFat: number
    loggedCarbs: number
    loggedSodium: number
  },
): Promise<void> {
  await offlineDb.dietLogMirror.update(clientUuid, {
    serverId: server.serverId,
    foodServerId: server.foodServerId,
    foodClientUuid: null,
    snapshotFoodName: server.snapshotFoodName,
    snapshotBrand: server.snapshotBrand,
    snapshotUnit: server.snapshotUnit,
    loggedCalories: server.loggedCalories,
    loggedProtein: server.loggedProtein,
    loggedFat: server.loggedFat,
    loggedCarbs: server.loggedCarbs,
    loggedSodium: server.loggedSodium,
    syncStatus: 'synced',
  })
}

/** Pull sync 用：把伺服器抓回來的一筆寫進鏡像（新增或覆蓋），一律標成 synced */
export async function upsertFromServer(record: DietLogMirrorRecord): Promise<void> {
  await offlineDb.dietLogMirror.put(record)
}

/**
 * 供 food-library 判斷「這筆本機未推送的自訂食物能不能直接刪除」用：食物一旦推送成功，
 * markSynced() 會把參照它的飲食紀錄的 foodClientUuid 清成 null（改存 foodServerId），
 * 所以還留著非 null foodClientUuid 的紀錄，一定是還沒推送、真的在用這筆食物。
 * foodClientUuid 沒有建索引（用量小，全表掃描即可，不用為此加 Dexie schema migration）。
 */
export async function isFoodReferencedLocally(foodClientUuid: string): Promise<boolean> {
  const match = await offlineDb.dietLogMirror
    .filter((record) => record.foodClientUuid === foodClientUuid)
    .first()
  return match !== undefined
}
