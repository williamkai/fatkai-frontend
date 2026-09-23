/**
 * Pull sync：把伺服器上有異動的訓練場次（含當下 sets、含已刪除）分頁抓回來，寫進本地鏡像。同一套
 * 「整輪成功才保存完成游標」邏輯，見 offline/sync/pullSyncCursor.ts 與 body-metric 的 pullSync.ts。
 */
import { createPagedPullSync, type ApplyItemOutcome } from '@/offline/sync/pullSyncCursor'

import { workoutLogAPI } from '../api'
import type { WorkoutLogItem, WorkoutLogSyncItem } from '../types'
import { applyServerItem } from './mirrorRepository'
import type { WorkoutSessionMirrorRecord } from './types'

export const SYNC_MODULE_KEY = 'workoutLog'

/** 只用到 base item 就有的欄位，接受 WorkoutLogSyncItem 或 create/update 回應的 WorkoutLogItem 皆可，
 *  供 useWorkoutLog.ts 線上直送成功後直接映射寫入本地鏡像，不用再多打一次 /sync。 */
export function toMirrorRecord(item: WorkoutLogItem): WorkoutSessionMirrorRecord {
  return {
    clientUuid: item.client_uuid,
    serverId: item.id,
    title: item.title,
    note: item.note,
    startTime: item.start_time,
    endTime: item.end_time,
    sets: item.sets.map((set) => ({
      exerciseServerId: set.exercise_id,
      exerciseClientUuid: null,
      exerciseName: set.exercise_name,
      exercisePart: set.exercise_part,
      weight: set.weight,
      reps: set.reps,
      rpe: set.rpe,
      restSeconds: set.rest_seconds,
    })),
    syncStatus: 'synced',
  }
}

async function applyItem(item: WorkoutLogSyncItem): Promise<ApplyItemOutcome> {
  return applyServerItem(item.client_uuid, item.deleted_at, async () => toMirrorRecord(item))
}

const pagedPullSync = createPagedPullSync<WorkoutLogSyncItem>({
  metaKey: SYNC_MODULE_KEY,
  // 包一層箭頭函式，不要直接傳 workoutLogAPI.sync：避免 module 載入當下就讀取屬性值，見
  // body-metric/offline/pullSync.ts 同一處的說明。
  fetchPage: (params) => workoutLogAPI.sync(params),
  applyItem,
})

/** 依游標分頁抓到抓完為止 */
export const syncFromServer = pagedPullSync.syncFromServer
