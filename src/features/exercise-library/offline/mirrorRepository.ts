/**
 * `exercise_catalog_mirror` 表的 CRUD 包裝——本地動作目錄快取（公開 wiki + 自己的私人/Fork），
 * 同時身兼離線手打自訂動作（案例 B）的 push queue。既有公開/私人動作在這張表裡永遠是
 * `syncStatus: 'synced'`，只讀不寫；只有本機新建立的自訂動作會是 `pending_create`。
 */
import { offlineDb } from '@/core/offline/db'

import type { ExerciseCatalogMirrorRecord, OfflineExerciseInput } from './types'

export async function createOfflineExercise(
  input: OfflineExerciseInput,
): Promise<ExerciseCatalogMirrorRecord> {
  const record: ExerciseCatalogMirrorRecord = {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    isPublic: true,
    creatorId: null,
    parentId: null,
    imageUrl: null,
    syncStatus: 'pending_create',
    updatedAt: new Date().toISOString(),
    ...input,
  }
  await offlineDb.exerciseCatalogMirror.put(record)
  return record
}

export async function listCatalog(): Promise<ExerciseCatalogMirrorRecord[]> {
  return offlineDb.exerciseCatalogMirror.toArray()
}

/** 離線挑選公開/私人動作（案例 A）用的關鍵字搜尋，直接在本地目錄快取裡找，不打 API */
export async function searchCatalog(keyword: string): Promise<ExerciseCatalogMirrorRecord[]> {
  const normalized = keyword.trim().toLowerCase()
  if (!normalized) return listCatalog()
  return offlineDb.exerciseCatalogMirror
    .filter(
      (record) =>
        record.name.toLowerCase().includes(normalized) ||
        (record.part ?? '').toLowerCase().includes(normalized) ||
        (record.exerciseType ?? '').toLowerCase().includes(normalized),
    )
    .toArray()
}

export async function getByClientUuid(
  clientUuid: string,
): Promise<ExerciseCatalogMirrorRecord | undefined> {
  return offlineDb.exerciseCatalogMirror.get(clientUuid)
}

/** 非 synced 狀態的列（目前只有 pending_create/conflict/blocked），供 push queue 使用 */
export async function listPending(): Promise<ExerciseCatalogMirrorRecord[]> {
  return offlineDb.exerciseCatalogMirror.where('syncStatus').notEqual('synced').toArray()
}

export async function setStatus(
  clientUuid: string,
  syncStatus: ExerciseCatalogMirrorRecord['syncStatus'],
): Promise<void> {
  await offlineDb.exerciseCatalogMirror.update(clientUuid, { syncStatus })
}

/** Push 成功後：原地把這筆標成 synced，帶入伺服器權威 id，不刪除——目錄快取要永久留著。
 *  建立即分支後，回應可能是 fork（isPublic=false、parentId 有值），要一併寫回，不能只更新 serverId。 */
export async function markSynced(
  clientUuid: string,
  server: { serverId: number; isPublic: boolean; parentId: number | null; updatedAt: string },
): Promise<void> {
  await offlineDb.exerciseCatalogMirror.update(clientUuid, { ...server, syncStatus: 'synced' })
}

/** Pull sync 用：把伺服器抓回來的一筆寫進目錄快取（新增或覆蓋），一律標成 synced */
export async function upsertFromServer(record: ExerciseCatalogMirrorRecord): Promise<void> {
  await offlineDb.exerciseCatalogMirror.put(record)
}

export async function removeByClientUuid(clientUuid: string): Promise<void> {
  await offlineDb.exerciseCatalogMirror.delete(clientUuid)
}

/** Partial 更新單一欄位子集，不動未帶到的欄位；同時服務「本機草稿的真正編輯」與「線上編輯
 *  成功後回頭 patch 本機快取那一列」兩種呼叫端，不需要靠 syncStatus 區分——草稿本來就還是
 *  pending_create、已同步項目本來就還是 synced，這裡都不動這個欄位。 */
export async function updateLocalFields(
  clientUuid: string,
  fields: Partial<OfflineExerciseInput>,
): Promise<void> {
  await offlineDb.exerciseCatalogMirror.update(clientUuid, {
    ...fields,
    updatedAt: new Date().toISOString(),
  })
}
