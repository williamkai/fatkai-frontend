/**
 * Pull sync：把伺服器上有異動的訓練場次（含當下 sets、含已刪除）分頁抓回來，寫進本地鏡像。
 * 同一套「依游標分頁抓到抓完為止」邏輯，見 body-metric 的 pullSync.ts。
 */
import { offlineDb } from '@/core/offline/db'

import { workoutLogAPI } from '../api'
import type { WorkoutLogItem, WorkoutLogSyncItem } from '../types'
import { upsertFromServer } from './mirrorRepository'
import type { WorkoutSessionMirrorRecord } from './types'

export const SYNC_MODULE_KEY = 'workoutLog'
const PER_PAGE = 100

async function readCursor(): Promise<string | null> {
  const meta = await offlineDb.syncMeta.get(SYNC_MODULE_KEY)
  return meta?.lastSyncedAt ?? null
}

async function writeCursor(lastSyncedAt: string): Promise<void> {
  await offlineDb.syncMeta.put({ module: SYNC_MODULE_KEY, lastSyncedAt })
}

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

async function applyPage(items: WorkoutLogSyncItem[]): Promise<string | null> {
  let latest: string | null = null
  for (const item of items) {
    if (item.deleted_at) {
      await offlineDb.workoutSessionMirror.delete(item.client_uuid)
    } else {
      await upsertFromServer(toMirrorRecord(item))
    }
    if (latest === null || item.updated_at > latest) {
      latest = item.updated_at
    }
  }
  return latest
}

/** 依游標分頁抓到抓完為止 */
export async function syncFromServer(): Promise<void> {
  const since = (await readCursor()) ?? undefined
  let page = 1

  for (;;) {
    const res = await workoutLogAPI.sync({ since, page, per_page: PER_PAGE })
    if (!res.result || !res.data) break

    const items = res.data.items
    const latestInPage = await applyPage(items)
    if (latestInPage) {
      await writeCursor(latestInPage)
    }

    if (items.length < PER_PAGE) break
    page += 1
  }
}
