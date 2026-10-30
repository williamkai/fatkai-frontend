/**
 * 純函式版的 push queue 邏輯（不依賴 Vue reactivity），供 `useDietLogSync` 使用，
 * 也供 `syncOrchestrator.ts` 在 App 啟動／斷線恢復時呼叫，不需要另外掛載一個 composable 實例。
 */
import type { PushBatchResult } from '@/offline/sync/syncOrchestrator'
import { AppError, isServerUnreachable } from '@/core/http/errors'
import { resolveFoodServerId } from '@/features/food-library/offline/pushQueue'
import { dietLogAPI } from '../api'
import {
  listPending,
  markSyncedIfUnchanged,
  removeRecord,
  setDraftStatus,
  type DietLogServerValues,
} from './mirrorRepository'
import type { DietLogItem } from '../types'
import type { DietLogMirrorRecord } from './types'

export type DietLogPushOutcome = 'ok' | 'skip' | 'network-down'

function toServerValues(data: DietLogItem): DietLogServerValues {
  return {
    serverId: data.id,
    foodServerId: data.food_item_id,
    snapshotFoodName: data.snapshot_food_name,
    snapshotBrand: data.snapshot_brand,
    snapshotUnit: data.snapshot_unit,
    loggedCalories: data.logged_calories,
    loggedProtein: data.logged_protein,
    loggedFat: data.logged_fat,
    loggedCarbs: data.logged_carbs,
    loggedSodium: data.logged_sodium,
  }
}

/** 補刪推送期間被使用者刪除的草稿在伺服器建立的孤兒紀錄；失敗只記錄，不影響這輪同步 */
async function deleteOrphanedCreate(serverId: number): Promise<void> {
  try {
    await dietLogAPI.delete(serverId)
  } catch (error) {
    console.warn('[diet-log pushQueue] 補刪孤兒紀錄失敗', serverId, error)
  }
}

/** 案例 A：draft.foodServerId 已經有值，直接用；案例 B：draft.foodClientUuid 指向尚未推送的自訂食物，
 *  必要時先推送那筆食物取得 id，兩階段同步不能顛倒順序（見 offline/types.ts 的說明）。 */
async function resolveFoodItemId(draft: DietLogMirrorRecord): Promise<number | null> {
  if (draft.foodServerId != null) return draft.foodServerId
  if (draft.foodClientUuid == null) return null
  return resolveFoodServerId(draft.foodClientUuid)
}

export async function pushDietLogDraft(draft: DietLogMirrorRecord): Promise<DietLogPushOutcome> {
  try {
    if (draft.syncStatus === 'pending_create') {
      const foodItemId = await resolveFoodItemId(draft)
      if (foodItemId == null) return 'skip'

      const res = await dietLogAPI.create({
        food_item_id: foodItemId,
        serving_count: draft.servingCount,
        meal_type: draft.mealType,
        record_at: draft.recordAt,
        client_uuid: draft.clientUuid,
      })
      if (!res.result || !res.data) return 'skip'
      const outcome = await markSyncedIfUnchanged(draft, toServerValues(res.data))
      // 推送期間使用者把這筆從未同步的草稿刪掉了：伺服器剛建立的紀錄成了孤兒，補刪，否則下次 pull 會讓它復活
      if (outcome === 'gone') await deleteOrphanedCreate(res.data.id)
      return 'ok'
    }

    if (draft.syncStatus === 'pending_update') {
      if (draft.serverId == null) return 'skip'
      const res = await dietLogAPI.update(draft.serverId, {
        serving_count: draft.servingCount,
        meal_type: draft.mealType,
        record_at: draft.recordAt,
      })
      if (!res.result || !res.data) return 'skip'
      await markSyncedIfUnchanged(draft, toServerValues(res.data))
      return 'ok'
    }

    if (draft.syncStatus === 'pending_delete') {
      if (draft.serverId == null) {
        await removeRecord(draft.clientUuid)
        return 'ok'
      }
      const res = await dietLogAPI.delete(draft.serverId)
      // 比照 create/update：2xx＋result:false 代表後端未刪除，保留本機刪除意圖
      if (!res.result) return 'skip'
      await removeRecord(draft.clientUuid)
      return 'ok'
    }

    return 'skip'
  } catch (error) {
    if (
      error instanceof AppError &&
      error.status === 404 &&
      (draft.syncStatus === 'pending_update' || draft.syncStatus === 'pending_delete')
    ) {
      await removeRecord(draft.clientUuid)
      return 'ok'
    }
    if (
      error instanceof AppError &&
      error.status === 404 &&
      draft.syncStatus === 'pending_create'
    ) {
      // 引用的食物已在其他裝置刪除：重試不會成功，標成 blocked 讓使用者改選食物，不再每輪都拋錯
      await setDraftStatus(draft.clientUuid, 'blocked')
      return 'skip'
    }
    if (isServerUnreachable(error)) return 'network-down'
    if (error instanceof AppError && (error.status === 400 || error.status === 422)) {
      // 草稿資料錯誤只跳過這筆；刪除意圖保留 pending_delete，避免 retryBlocked 將它改成更新。
      if (draft.syncStatus !== 'pending_delete') {
        await setDraftStatus(draft.clientUuid, 'blocked')
      }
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
export async function pushAllPendingDietLogs(): Promise<PushBatchResult> {
  const pending = await listPending()
  let undelivered = 0
  let firstError: unknown
  for (const draft of pending) {
    try {
      const outcome = await pushDietLogDraft(draft)
      if (outcome === 'network-down') return { networkDown: true, undelivered }
      // skip＝blocked／conflict／無法解析引用而本輪未送達，回報給 orchestrator 避免誤報「同步完成」
      if (outcome === 'skip') undelivered += 1
    } catch (error) {
      // 單筆未預期錯誤（409／確定性 5xx 等）不可擋住後面的草稿；該筆維持 pending，
      // 本輪結束後再丟出第一個錯誤，讓呼叫端照舊記錄。
      firstError ??= error
      undelivered += 1
    }
  }
  if (firstError !== undefined) throw firstError
  return { networkDown: false, undelivered }
}
