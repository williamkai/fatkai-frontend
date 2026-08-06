/**
 * Pull sync：把伺服器上有異動的動作（所有 Public + 自己的 Private，含已刪除）分頁抓回來，
 * 寫進本地目錄快取。同一套「依游標分頁抓到抓完為止」邏輯，見 body-metric 的 pullSync.ts。
 */
import { offlineDb } from '@/core/offline/db'

import { exerciseAPI } from '../api'
import type { ExerciseSyncItem } from '../types'
import { upsertFromServer } from './mirrorRepository'
import type { ExerciseCatalogMirrorRecord } from './types'

export const SYNC_MODULE_KEY = 'exerciseCatalog'
const PER_PAGE = 100

async function readCursor(): Promise<string | null> {
  const meta = await offlineDb.syncMeta.get(SYNC_MODULE_KEY)
  return meta?.lastSyncedAt ?? null
}

async function writeCursor(lastSyncedAt: string): Promise<void> {
  await offlineDb.syncMeta.put({ module: SYNC_MODULE_KEY, lastSyncedAt })
}

function toMirrorRecord(item: ExerciseSyncItem): ExerciseCatalogMirrorRecord {
  return {
    clientUuid: item.client_uuid,
    serverId: item.id,
    name: item.name,
    part: item.part,
    exerciseType: item.exercise_type,
    description: item.description,
    isPublic: item.is_public,
    creatorId: item.creator_id,
    parentId: item.parent_id,
    imageUrl: item.image_url ?? null,
    syncStatus: 'synced',
    updatedAt: item.updated_at,
  }
}

async function applyPage(items: ExerciseSyncItem[]): Promise<string | null> {
  let latest: string | null = null
  for (const item of items) {
    if (item.deleted_at) {
      await offlineDb.exerciseCatalogMirror.delete(item.client_uuid)
    } else {
      await upsertFromServer(toMirrorRecord(item))
    }
    if (latest === null || item.updated_at > latest) {
      latest = item.updated_at
    }
  }
  return latest
}

/** 依游標分頁抓到抓完為止；公開目錄資料量可能不小，同一套邏輯處理首次全量同步與例行增量同步 */
export async function syncFromServer(): Promise<void> {
  const since = (await readCursor()) ?? undefined
  let page = 1

  for (;;) {
    const res = await exerciseAPI.sync({ since, page, per_page: PER_PAGE })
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
