/**
 * 純函式版的 push queue 邏輯（不依賴 Vue reactivity），供 `useExerciseCatalogSync` 使用，也直接
 * 供 WorkoutLog 離線建立案例 B（手打自訂動作尚未推送）呼叫 `resolveExerciseServerId` 解析
 * server id，不需要另外掛載一個 composable 實例。
 */
import { AppError } from '@/core/http/errors'

import { exerciseAPI } from '../api'
import { getByClientUuid, listPending, markSynced, setStatus } from './mirrorRepository'
import type { ExerciseCatalogMirrorRecord } from './types'

export type ExercisePushOutcome = 'ok' | 'skip' | 'network-down'

export async function pushExerciseDraft(
  draft: ExerciseCatalogMirrorRecord,
): Promise<ExercisePushOutcome> {
  if (draft.syncStatus !== 'pending_create') return 'skip'
  try {
    const res = await exerciseAPI.create({
      name: draft.name,
      part: draft.part ?? undefined,
      exercise_type: draft.exerciseType ?? undefined,
      description: draft.description ?? undefined,
      client_uuid: draft.clientUuid,
    })
    if (!res.result || !res.data) return 'skip'
    await markSynced(draft.clientUuid, {
      serverId: res.data.id,
      isPublic: res.data.is_public,
      parentId: res.data.parent_id,
      updatedAt: res.data.updated_at,
    })
    return 'ok'
  } catch (error) {
    if (error instanceof AppError && error.status === 0) return 'network-down'
    if (error instanceof AppError && error.status === 403) {
      await setStatus(draft.clientUuid, 'blocked')
      return 'skip'
    }
    // 建立即分支上線後，同名同部位的手打動作會改成自動 fork，正常情況不會再收到 409；
    // 保留這個分支給真正意外的衝突（例如伺服器端另有其他唯一性規則）。
    if (error instanceof AppError && error.status === 409) {
      await setStatus(draft.clientUuid, 'conflict')
      return 'skip'
    }
    throw error
  }
}

/**
 * 確保某筆本地動作已經有 serverId：已經有（synced，或案例 A 直接引用的公開/私人動作）就直接
 * 回傳；還沒有（案例 B、尚未推送的自訂動作）就立刻同步推送一次，成功才回傳新 id。
 * 供 WorkoutLog 離線建立時解析每一組的 `exercise_id`。
 */
export async function resolveExerciseServerId(clientUuid: string): Promise<number | null> {
  const record = await getByClientUuid(clientUuid)
  if (!record) return null
  if (record.serverId != null) return record.serverId

  const outcome = await pushExerciseDraft(record)
  if (outcome !== 'ok') return null

  const updated = await getByClientUuid(clientUuid)
  return updated?.serverId ?? null
}

/** 依序推送所有待送出的自訂動作；遇到斷線就整批中止，其餘留給下次 syncNow 重試 */
export async function pushAllPendingExercises(): Promise<void> {
  const pending = await listPending()
  for (const draft of pending) {
    const outcome = await pushExerciseDraft(draft)
    if (outcome === 'network-down') break
  }
}
