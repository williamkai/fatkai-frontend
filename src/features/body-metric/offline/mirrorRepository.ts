/**
 * `body_metric_mirror` 表的 CRUD 包裝——本地永久鏡像（`docs/local-mirror-sync-design.md`），
 * 不是只存待同步草稿。從未同步過（`serverId === null`）的列，編輯／刪除一律直接原地覆寫或刪除，
 * 絕不呼叫 API；已經在鏡像裡的列（Pull sync 抓回來的、或先前已同步過的）一律「原地標記」為
 * `pending_update`/`pending_delete`，同一個 `clientUuid` 全程不變——身分穩定是統一用 `clientUuid`
 * 當主鍵的重點，編輯／刪除都不該另外生一個新的 `clientUuid` 包裝列。
 */
import type { ProfileSnapshotRecord } from '@/offline/storage/db'
import { offlineDb } from '@/offline/storage/db'
import { createDraftDeleteHelper } from '@/offline/mirror/createDraftDeleteHelper'
import {
  createMirrorTableHelpers,
  type RevisionWriteOutcome,
} from '@/offline/mirror/createMirrorTableHelpers'
import { nextRevision } from '@/offline/mirror/mirrorRevision'

import { calculateOfflineBmr } from './bmrCalculator'
import type { BodyMetricMirrorRecord, BodyMetricSyncStatus, OfflineBodyMetricInput } from './types'

function computeBmrFields(
  input: OfflineBodyMetricInput,
  profile: ProfileSnapshotRecord | null,
  /** 該列自己的 calorieOffset 快照；非 null 時優先於目前 profile（後端更新時沿用列上的快照） */
  planCalorieOffset: number | null = null,
): Pick<BodyMetricMirrorRecord, 'bmr' | 'tdee' | 'targetCalories'> {
  const { bmr, tdee, targetCalories } = calculateOfflineBmr({
    weight: input.weight,
    height: input.height,
    activityLevel: input.activityLevel,
    recordDate: input.recordDate,
    gender: profile?.gender ?? null,
    birthday: profile?.birthday ?? null,
    calorieOffset: planCalorieOffset ?? profile?.calorieOffset ?? null,
  })
  return { bmr, tdee, targetCalories }
}

export async function createDraft(
  input: OfflineBodyMetricInput,
  profile: ProfileSnapshotRecord | null,
  clientUuid?: string,
): Promise<BodyMetricMirrorRecord> {
  const record: BodyMetricMirrorRecord = {
    clientUuid: clientUuid ?? crypto.randomUUID(),
    serverId: null,
    recordDate: input.recordDate,
    weight: input.weight,
    height: input.height,
    bodyFat: input.bodyFat,
    activityLevel: input.activityLevel,
    goalType: null,
    calorieOffset: null,
    syncStatus: 'pending_create',
    localRevision: 1,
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
    localRevision: nextRevision(existing),
    // 比照後端 body_metric_service：更新時沿用該列的 goalType／calorieOffset 快照，只有列上沒有才退回目前 profile
    ...computeBmrFields(input, profile, existing.calorieOffset),
  }
  await offlineDb.bodyMetricMirror.put(updated)
  return updated
}

const tableHelpers = createMirrorTableHelpers<BodyMetricMirrorRecord, BodyMetricSyncStatus>(
  offlineDb.bodyMetricMirror,
  'synced',
)

/** 線上直送更新的版本憑證與回應寫回（見 offline/mirror/onlineMutation.ts） */
export const mirrorTable = tableHelpers

export const deleteDraft = createDraftDeleteHelper<BodyMetricMirrorRecord, BodyMetricSyncStatus>(
  offlineDb.bodyMetricMirror,
  'pending_delete',
)

/** 非 synced 狀態的列（pending_create/update/delete、conflict、blocked），供 push queue 與「待同步 N 筆」badge 使用 */
export const listPending = tableHelpers.listPending

export const removeRecord = tableHelpers.removeRecord

export const setDraftStatus = tableHelpers.setStatus

export type BodyMetricServerValues = {
  serverId: number
  /** 後端會繼承舊紀錄的 height／activity_level 並重算快照，回應的量測欄位才是權威值 */
  weight: number
  height: number | null
  bodyFat: number | null
  activityLevel: BodyMetricMirrorRecord['activityLevel']
  bmr: number | null
  tdee: number | null
  targetCalories: number | null
  goalType: BodyMetricMirrorRecord['goalType']
  calorieOffset: number | null
}

/**
 * Push 成功後：原地把這筆標成 synced，帶入伺服器權威值，不刪除——鏡像要永久留著。
 * 以送出當下的草稿做 compare-and-set：等待 API 期間使用者又編輯或刪除，只帶入 serverId，
 * 保留較新的本機內容與 pending 狀態（刪除意圖維持 pending_delete），下一輪再送。
 */
export function markSyncedIfUnchanged(
  pushed: BodyMetricMirrorRecord,
  server: BodyMetricServerValues,
): Promise<RevisionWriteOutcome> {
  return tableHelpers.markSyncedIfRevisionUnchanged(pushed, server, {
    idPatch: { serverId: server.serverId },
    supersededStatus: (current) =>
      current.syncStatus === 'pending_delete' ? 'pending_delete' : 'pending_update',
  })
}

/** Pull sync 用：把伺服器抓回來的一筆寫進鏡像（新增或覆蓋），一律標成 synced。 */
export const upsertFromServer = tableHelpers.upsertFromServer

/** Pull sync 逐筆套用用：本機有未上傳的草稿時跳過覆寫／刪除，見 createMirrorTableHelpers.ts。 */
export const applyServerItem = tableHelpers.applyServerItem
