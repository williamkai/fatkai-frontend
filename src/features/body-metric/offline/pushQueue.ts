/**
 * 純函式版的 push queue 邏輯（不依賴 Vue reactivity），供 `useBodyMetricSync` 使用，
 * 也供 `syncOrchestrator.ts` 在 App 啟動／斷線恢復時呼叫，不需要另外掛載一個 composable 實例。
 */
import { AppError, isServerUnreachable } from '@/core/http/errors'

import { bodyMetricAPI } from '../api'
import { listPending, markSynced, removeRecord, setDraftStatus } from './mirrorRepository'
import type { BodyMetricMirrorRecord } from './types'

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
      await markSynced(draft.clientUuid, {
        serverId: res.data.id,
        bmr: res.data.bmr,
        tdee: res.data.tdee,
        targetCalories: res.data.target_calories,
        goalType: res.data.goal_type,
        calorieOffset: res.data.calorie_offset,
      })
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
      await markSynced(draft.clientUuid, {
        serverId: res.data.id,
        bmr: res.data.bmr,
        tdee: res.data.tdee,
        targetCalories: res.data.target_calories,
        goalType: res.data.goal_type,
        calorieOffset: res.data.calorie_offset,
      })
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
 *  供呼叫端判斷要不要跳過緊接著注定失敗的 pull。 */
export async function pushAllPendingBodyMetric(): Promise<{ networkDown: boolean }> {
  const pending = await listPending()
  for (const draft of pending) {
    const outcome = await pushBodyMetricDraft(draft)
    if (outcome === 'network-down') return { networkDown: true }
  }
  return { networkDown: false }
}
