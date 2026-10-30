/**
 * 純函式版的 push queue 邏輯（不依賴 Vue reactivity），供 `useWorkoutLogSync` 使用，
 * 也供 `syncOrchestrator.ts` 在 App 啟動／斷線恢復時呼叫，不需要另外掛載一個 composable 實例。
 */
import type { PushBatchResult } from '@/offline/sync/syncOrchestrator'
import { AppError, isServerUnreachable } from '@/core/http/errors'
import { resolveExerciseServerId } from '@/features/exercise-library/offline/pushQueue'
import { workoutLogAPI } from '../api'
import type { CreateWorkoutSetData } from '../types'
import { normalizeRpe } from '../utils/normalizeRpe'
import {
  listPending,
  markSyncedIfUnchanged,
  removeRecord,
  setDraftStatus,
} from './mirrorRepository'
import type { OfflineWorkoutSessionInput, WorkoutSessionMirrorRecord } from './types'

export type WorkoutLogPushOutcome = 'ok' | 'skip' | 'network-down'

/** 草稿的組沒有任何可解析的動作引用（server id 與 clientUuid 皆空）：重試也不可能成功，需使用者重選動作。 */
class UnresolvableExerciseReferenceError extends Error {}

/** 案例 A/B 跟 DietLog 的食物引用是同一套設計，只是換成動作；見 offline/types.ts 的說明。
 *  任何一組解析失敗就整包放棄這次 push（session+sets 是不可切分單位），留給下次同步重試。 */
async function resolveSets(
  draft: WorkoutSessionMirrorRecord,
): Promise<CreateWorkoutSetData[] | null> {
  const resolved: CreateWorkoutSetData[] = []
  for (const set of draft.sets) {
    if (set.exerciseServerId == null && !set.exerciseClientUuid) {
      throw new UnresolvableExerciseReferenceError('訓練組的動作引用已失效')
    }
    const exerciseId =
      set.exerciseServerId ??
      (set.exerciseClientUuid ? await resolveExerciseServerId(set.exerciseClientUuid) : null)
    if (exerciseId == null) return null
    resolved.push({
      exercise_id: exerciseId,
      weight: set.weight,
      reps: set.reps,
      rpe: normalizeRpe(set.rpe),
      rest_seconds: set.restSeconds,
    })
  }
  return resolved
}

function toMarkSyncedInput(
  serverId: number,
  data: {
    title: string | null
    note: string | null
    start_time: string
    end_time: string | null
    sets: Array<{
      exercise_id: number
      exercise_name: string | null
      exercise_part: string | null
      weight: number
      reps: number
      rpe: number | null
      rest_seconds: number | null
    }>
  },
): { serverId: number } & OfflineWorkoutSessionInput {
  return {
    serverId,
    title: data.title,
    note: data.note,
    startTime: data.start_time,
    endTime: data.end_time,
    sets: data.sets.map((set) => ({
      exerciseServerId: set.exercise_id,
      exerciseClientUuid: null,
      exerciseName: set.exercise_name,
      exercisePart: set.exercise_part,
      weight: set.weight,
      reps: set.reps,
      rpe: set.rpe,
      restSeconds: set.rest_seconds,
    })),
  }
}

/** 補刪推送期間被使用者刪除的草稿在伺服器建立的孤兒場次；失敗只記錄，不影響這輪同步 */
async function deleteOrphanedCreate(serverId: number): Promise<void> {
  try {
    await workoutLogAPI.delete(serverId)
  } catch (error) {
    console.warn('[workout-log pushQueue] 補刪孤兒場次失敗', serverId, error)
  }
}

/** pending_update 收到 404：場次真的不在 → 移除本機；場次還在（是引用的動作被刪）→ 保留編輯並標成 blocked */
async function resolveUpdateNotFound(
  draft: WorkoutSessionMirrorRecord,
): Promise<WorkoutLogPushOutcome> {
  try {
    await workoutLogAPI.getById(draft.serverId as number)
  } catch (error) {
    if (error instanceof AppError && error.status === 404) {
      await removeRecord(draft.clientUuid)
      return 'ok'
    }
    if (isServerUnreachable(error)) return 'network-down'
    throw error
  }
  await setDraftStatus(draft.clientUuid, 'blocked')
  return 'skip'
}

export async function pushWorkoutLogDraft(
  draft: WorkoutSessionMirrorRecord,
): Promise<WorkoutLogPushOutcome> {
  try {
    if (draft.syncStatus === 'pending_create') {
      const sets = await resolveSets(draft)
      if (sets == null) return 'skip'

      const res = await workoutLogAPI.create({
        title: draft.title,
        note: draft.note,
        start_time: draft.startTime,
        end_time: draft.endTime,
        sets,
        client_uuid: draft.clientUuid,
      })
      if (!res.result || !res.data) return 'skip'
      const outcome = await markSyncedIfUnchanged(draft, toMarkSyncedInput(res.data.id, res.data))
      // 推送期間使用者把這筆從未同步的草稿刪掉了：伺服器剛建立的場次成了孤兒，補刪，否則下次 pull 會讓它復活
      if (outcome === 'gone') await deleteOrphanedCreate(res.data.id)
      return 'ok'
    }

    if (draft.syncStatus === 'pending_update') {
      if (draft.serverId == null) return 'skip'
      const sets = await resolveSets(draft)
      if (sets == null) return 'skip'

      const res = await workoutLogAPI.update(draft.serverId, {
        title: draft.title,
        note: draft.note,
        start_time: draft.startTime,
        end_time: draft.endTime,
        sets,
      })
      if (!res.result || !res.data) return 'skip'
      await markSyncedIfUnchanged(draft, toMarkSyncedInput(res.data.id, res.data))
      return 'ok'
    }

    if (draft.syncStatus === 'pending_delete') {
      if (draft.serverId == null) {
        await removeRecord(draft.clientUuid)
        return 'ok'
      }
      const res = await workoutLogAPI.delete(draft.serverId)
      // 比照 create/update：2xx＋result:false 代表後端未刪除，保留本機刪除意圖
      if (!res.result) return 'skip'
      await removeRecord(draft.clientUuid)
      return 'ok'
    }

    return 'skip'
  } catch (error) {
    if (error instanceof UnresolvableExerciseReferenceError) {
      // 永遠無法解析的動作引用：標成 blocked 讓使用者看見並編輯後重試，而非停在待同步重複 skip
      if (draft.syncStatus !== 'pending_delete') await setDraftStatus(draft.clientUuid, 'blocked')
      return 'skip'
    }
    if (
      error instanceof AppError &&
      error.status === 404 &&
      draft.syncStatus === 'pending_delete'
    ) {
      await removeRecord(draft.clientUuid)
      return 'ok'
    }
    if (
      error instanceof AppError &&
      error.status === 404 &&
      draft.syncStatus === 'pending_update'
    ) {
      // 後端 update_session 對已刪除的「動作」也回 404，不能單憑 404 判斷場次被刪：先查場次是否還在
      return resolveUpdateNotFound(draft)
    }
    if (isServerUnreachable(error)) return 'network-down'
    if (
      error instanceof AppError &&
      (error.status === 400 || error.status === 409 || error.status === 422)
    ) {
      // 草稿資料錯誤（409：client_uuid 撞到其他使用者的場次）只跳過這筆；刪除意圖保留 pending_delete，避免 retryBlocked 將它改成更新。
      if (draft.syncStatus !== 'pending_delete') {
        await setDraftStatus(draft.clientUuid, 'blocked')
      }
      return 'skip'
    }
    if (
      error instanceof AppError &&
      error.status === 404 &&
      draft.syncStatus === 'pending_create'
    ) {
      // 後端 create_session 對已刪除／不存在的動作回 404：重試不會成功，標成 blocked 讓使用者改動作
      await setDraftStatus(draft.clientUuid, 'blocked')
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
export async function pushAllPendingWorkoutLogs(): Promise<PushBatchResult> {
  const pending = await listPending()
  let undelivered = 0
  let firstError: unknown
  for (const draft of pending) {
    try {
      const outcome = await pushWorkoutLogDraft(draft)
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
