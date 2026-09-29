/**
 * 純函式版的 push queue 邏輯（不依賴 Vue reactivity），供 `useWorkoutLogSync` 使用，
 * 也供 `syncOrchestrator.ts` 在 App 啟動／斷線恢復時呼叫，不需要另外掛載一個 composable 實例。
 */
import { AppError, isServerUnreachable } from '@/core/http/errors'
import { resolveExerciseServerId } from '@/features/exercise-library/offline/pushQueue'
import { workoutLogAPI } from '../api'
import type { CreateWorkoutSetData } from '../types'
import { normalizeRpe } from '../utils/normalizeRpe'
import { listPending, markSynced, removeRecord, setDraftStatus } from './mirrorRepository'
import type { OfflineWorkoutSessionInput, WorkoutSessionMirrorRecord } from './types'

export type WorkoutLogPushOutcome = 'ok' | 'skip' | 'network-down'

/** 案例 A/B 跟 DietLog 的食物引用是同一套設計，只是換成動作；見 offline/types.ts 的說明。
 *  任何一組解析失敗就整包放棄這次 push（session+sets 是不可切分單位），留給下次同步重試。 */
async function resolveSets(
  draft: WorkoutSessionMirrorRecord,
): Promise<CreateWorkoutSetData[] | null> {
  const resolved: CreateWorkoutSetData[] = []
  for (const set of draft.sets) {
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
      await markSynced(draft.clientUuid, toMarkSyncedInput(res.data.id, res.data))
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
      await markSynced(draft.clientUuid, toMarkSyncedInput(res.data.id, res.data))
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
    if (
      error instanceof AppError &&
      error.status === 404 &&
      (draft.syncStatus === 'pending_update' || draft.syncStatus === 'pending_delete')
    ) {
      await removeRecord(draft.clientUuid)
      return 'ok'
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
    if (error instanceof AppError && error.status === 403) {
      await setDraftStatus(draft.clientUuid, 'blocked')
      return 'skip'
    }
    throw error
  }
}

/** 依序推送所有待送出的草稿；遇到斷線就整批中止，其餘留給下次同步重試。回傳是否曾遇到斷線，
 *  供呼叫端判斷要不要跳過緊接著注定失敗的 pull。 */
export async function pushAllPendingWorkoutLogs(): Promise<{ networkDown: boolean }> {
  const pending = await listPending()
  for (const draft of pending) {
    const outcome = await pushWorkoutLogDraft(draft)
    if (outcome === 'network-down') return { networkDown: true }
  }
  return { networkDown: false }
}
