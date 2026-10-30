/**
 * 純函式版的 push queue 邏輯（不依賴 Vue reactivity），供 `useBodyMetricSync` 使用，
 * 也供 `syncOrchestrator.ts` 在 App 啟動／斷線恢復時呼叫，不需要另外掛載一個 composable 實例。
 */
import type { PushBatchResult } from '@/offline/sync/syncOrchestrator'
import { AppError, isServerUnreachable } from '@/core/http/errors'

import { bodyMetricAPI } from '../api'
import {
  listPending,
  markSyncedIfUnchanged,
  removeRecord,
  setDraftStatus,
} from './mirrorRepository'
import type { BodyMetricItem } from '../types'
import type { BodyMetricMirrorRecord } from './types'
import type { BodyMetricServerValues } from './mirrorRepository'

/** 伺服器回應是權威資料：量測欄位（可能由舊紀錄繼承）與代謝快照整筆套用回鏡像 */
function toMarkSyncedInput(data: BodyMetricItem): BodyMetricServerValues {
  return {
    serverId: data.id,
    weight: data.weight,
    height: data.height,
    bodyFat: data.body_fat,
    activityLevel: data.activity_level,
    bmr: data.bmr,
    tdee: data.tdee,
    targetCalories: data.target_calories,
    goalType: data.goal_type,
    calorieOffset: data.calorie_offset,
  }
}

/** 補刪推送期間被使用者刪除的草稿在伺服器建立的孤兒紀錄；失敗只記錄，不影響這輪同步 */
async function deleteOrphanedCreate(serverId: number): Promise<void> {
  try {
    await bodyMetricAPI.delete(serverId)
  } catch (error) {
    console.warn('[body-metric pushQueue] 補刪孤兒紀錄失敗', serverId, error)
  }
}

export type BodyMetricPushOutcome = 'ok' | 'skip' | 'network-down'

export async function pushBodyMetricDraft(
  draft: BodyMetricMirrorRecord,
): Promise<BodyMetricPushOutcome> {
  try {
    if (draft.syncStatus === 'pending_create') {
      const res = await bodyMetricAPI.create({
        record_date: draft.recordDate,
        weight: draft.weight,
        height: draft.height,
        body_fat: draft.bodyFat,
        activity_level: draft.activityLevel ?? undefined,
        client_uuid: draft.clientUuid,
      })
      if (!res.result || !res.data) return 'skip'
      const outcome = await markSyncedIfUnchanged(draft, toMarkSyncedInput(res.data))
      // 推送期間使用者把這筆從未同步的草稿刪掉了：伺服器剛建立的紀錄成了孤兒，補刪，否則下次 pull 會讓它復活
      if (outcome === 'gone') await deleteOrphanedCreate(res.data.id)
      return 'ok'
    }

    if (draft.syncStatus === 'pending_update') {
      if (draft.serverId == null) return 'skip'
      const res = await bodyMetricAPI.update(draft.serverId, {
        weight: draft.weight,
        height: draft.height,
        body_fat: draft.bodyFat,
        activity_level: draft.activityLevel ?? undefined,
      })
      if (!res.result || !res.data) return 'skip'
      await markSyncedIfUnchanged(draft, toMarkSyncedInput(res.data))
      return 'ok'
    }

    if (draft.syncStatus === 'pending_delete') {
      if (draft.serverId == null) {
        await removeRecord(draft.clientUuid)
        return 'ok'
      }
      const res = await bodyMetricAPI.delete(draft.serverId)
      // 比照 create/update：2xx＋result:false 代表後端未刪除，保留本機刪除意圖
      if (!res.result) return 'skip'
      await removeRecord(draft.clientUuid)
      return 'ok'
    }

    return 'skip'
  } catch (error) {
    // pending_update/pending_delete 打到已被別的裝置刪除的紀錄：視為成功，不當錯誤處理
    if (
      error instanceof AppError &&
      error.status === 404 &&
      (draft.syncStatus === 'pending_update' || draft.syncStatus === 'pending_delete')
    ) {
      await removeRecord(draft.clientUuid)
      return 'ok'
    }
    if (isServerUnreachable(error)) return 'network-down'
    if (error instanceof AppError && (error.status === 400 || error.status === 422)) {
      // 草稿資料錯誤只跳過這筆；刪除意圖保留 pending_delete，避免 retryBlocked 將它改成更新。
      if (draft.syncStatus !== 'pending_delete') {
        await setDraftStatus(draft.clientUuid, 'blocked')
      }
      return 'skip'
    }
    if (error instanceof AppError && error.status === 409) {
      await setDraftStatus(draft.clientUuid, 'conflict')
      return 'skip'
    }
    if (error instanceof AppError && error.status === 403) {
      await setDraftStatus(draft.clientUuid, 'blocked')
      return 'skip'
    }
    throw error
  }
}

/** 依序推送所有待送出的草稿；遇到斷線就整批中止，其餘留給下次同步重試。回傳是否曾遇到斷線，
 *  供呼叫端判斷要不要跳過緊接著注定失敗的 pull，以及未送達（skip／blocked／conflict）的筆數。 */
export async function pushAllPendingBodyMetric(): Promise<PushBatchResult> {
  const pending = await listPending()
  let undelivered = 0
  let firstError: unknown
  for (const draft of pending) {
    try {
      const outcome = await pushBodyMetricDraft(draft)
      if (outcome === 'network-down') return { networkDown: true, undelivered }
      // skip＝blocked／conflict／無法解析引用而本輪未送達，回報給 orchestrator 避免誤報「同步完成」
      if (outcome === 'skip') undelivered += 1
    } catch (error) {
      // 單筆未預期錯誤不可擋住後面的草稿；該筆維持 pending，本輪結束後再丟出第一個錯誤。
      firstError ??= error
      undelivered += 1
    }
  }
  if (firstError !== undefined) throw firstError
  return { networkDown: false, undelivered }
}
