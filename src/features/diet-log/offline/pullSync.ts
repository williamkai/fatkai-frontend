/**
 * Pull sync：把伺服器上有異動（含已刪除）的飲食紀錄分頁抓回來，寫進本地鏡像。
 * 同一套「依游標分頁抓到抓完為止」邏輯，見 body-metric 的 pullSync.ts。
 */
import { offlineDb } from '@/core/offline/db'

import { dietLogAPI } from '../api'
import type { DietLogItem, DietLogSyncItem } from '../types'
import { upsertFromServer } from './mirrorRepository'
import type { DietLogMirrorRecord } from './types'

export const SYNC_MODULE_KEY = 'dietLog'
const PER_PAGE = 100

async function readCursor(): Promise<string | null> {
  const meta = await offlineDb.syncMeta.get(SYNC_MODULE_KEY)
  return meta?.lastSyncedAt ?? null
}

async function writeCursor(lastSyncedAt: string): Promise<void> {
  await offlineDb.syncMeta.put({ module: SYNC_MODULE_KEY, lastSyncedAt })
}

/** 只用到 base item 就有的欄位，接受 DietLogSyncItem 或 create/update 回應的 DietLogItem 皆可，
 *  供 useDietLog.ts 線上直送成功後直接映射寫入本地鏡像，不用再多打一次 /sync。 */
export function toMirrorRecord(item: DietLogItem): DietLogMirrorRecord {
  return {
    clientUuid: item.client_uuid,
    serverId: item.id,
    recordAt: item.record_at,
    mealType: item.meal_type,
    servingCount: item.serving_count,
    foodServerId: item.food_item_id,
    foodClientUuid: null,
    snapshotFoodName: item.snapshot_food_name,
    snapshotBrand: item.snapshot_brand,
    snapshotUnit: item.snapshot_unit,
    loggedCalories: item.logged_calories,
    loggedProtein: item.logged_protein,
    loggedFat: item.logged_fat,
    loggedCarbs: item.logged_carbs,
    loggedSodium: item.logged_sodium,
    syncStatus: 'synced',
  }
}

async function applyPage(items: DietLogSyncItem[]): Promise<string | null> {
  let latest: string | null = null
  for (const item of items) {
    if (item.deleted_at) {
      await offlineDb.dietLogMirror.delete(item.client_uuid)
    } else {
      await upsertFromServer(toMirrorRecord(item))
    }
    if (latest === null || item.updated_at > latest) {
      latest = item.updated_at
    }
  }
  return latest
}

/** 依游標分頁抓到抓完為止；一萬筆的首次同步跟 0 筆的例行檢查是同一套邏輯 */
export async function syncFromServer(): Promise<void> {
  const since = (await readCursor()) ?? undefined
  let page = 1

  for (;;) {
    const res = await dietLogAPI.sync({ since, page, per_page: PER_PAGE })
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
