/**
 * `diet_log_mirror` 表的 CRUD 包裝——本地永久鏡像，同 body-metric 的 mirrorRepository 設計：
 * 從未同步過（`serverId === null`）的列，編輯／刪除一律直接原地覆寫或刪除，絕不呼叫 API；
 * 已經在鏡像裡的列一律「原地標記」為 `pending_update`/`pending_delete`，`clientUuid` 全程不變。
 */
import { offlineDb } from '@/offline/storage/db'
import { createDraftDeleteHelper } from '@/offline/mirror/createDraftDeleteHelper'
import {
  createMirrorTableHelpers,
  type RevisionWriteOutcome,
} from '@/offline/mirror/createMirrorTableHelpers'
import { nextRevision } from '@/offline/mirror/mirrorRevision'

import type { DietLogMirrorRecord, DietLogSyncStatus, OfflineDietLogInput } from './types'

/** 帶入 clientUuid 時以同一個主鍵覆寫（put），同一筆紀錄重送不會多出第二筆草稿（L-087） */
export async function createDraft(
  input: OfflineDietLogInput,
  clientUuid: string = crypto.randomUUID(),
): Promise<DietLogMirrorRecord> {
  const record: DietLogMirrorRecord = {
    clientUuid,
    serverId: null,
    syncStatus: 'pending_create',
    localRevision: 1,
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
    localRevision: nextRevision(existing),
  }
  await offlineDb.dietLogMirror.put(updated)
  return updated
}

const tableHelpers = createMirrorTableHelpers<DietLogMirrorRecord, DietLogSyncStatus>(
  offlineDb.dietLogMirror,
  'synced',
)

/** 線上直送更新的版本憑證與回應寫回（見 offline/mirror/onlineMutation.ts） */
export const mirrorTable = tableHelpers

export const deleteDraft = createDraftDeleteHelper<DietLogMirrorRecord, DietLogSyncStatus>(
  offlineDb.dietLogMirror,
  'pending_delete',
)

/** 非 synced 狀態的列，供 push queue 與「待同步 N 筆」badge 使用 */
export const listPending = tableHelpers.listPending

export const removeRecord = tableHelpers.removeRecord

export const setDraftStatus = tableHelpers.setStatus

export type DietLogServerValues = {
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
}

/**
 * Push 成功後：原地標成 synced，帶入伺服器權威的快照/營養素值，不刪除——鏡像要永久留著。
 * 以送出當下的草稿做 compare-and-set（M-003）：等待 API 期間使用者又編輯或刪除，只帶入身分欄位
 * （serverId、食物改存 foodServerId），保留較新的本機份數／餐別與 pending 狀態，下一輪再送。
 */
export function markSyncedIfUnchanged(
  pushed: DietLogMirrorRecord,
  server: DietLogServerValues,
): Promise<RevisionWriteOutcome> {
  return tableHelpers.markSyncedIfRevisionUnchanged(
    pushed,
    { ...server, foodClientUuid: null },
    {
      idPatch: {
        serverId: server.serverId,
        foodServerId: server.foodServerId,
        foodClientUuid: null,
      },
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

/** 本機飲食紀錄已引用過的食物伺服器 id（略過待刪除的紀錄），供食物庫「尚未使用過的公開」範圍判斷 */
export async function listUsedFoodServerIds(): Promise<Set<number>> {
  const records = await offlineDb.dietLogMirror
    .filter((record) => record.syncStatus !== 'pending_delete' && record.foodServerId !== null)
    .toArray()
  return new Set(records.map((record) => record.foodServerId as number))
}
