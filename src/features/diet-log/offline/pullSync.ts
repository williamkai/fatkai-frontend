/**
 * Pull sync：把伺服器上有異動（含已刪除）的飲食紀錄分頁抓回來，寫進本地鏡像。同一套「整輪成功才
 * 保存完成游標」邏輯，見 offline/sync/pullSyncCursor.ts 與 body-metric 的 pullSync.ts。
 */
import { createPagedPullSync, type ApplyItemOutcome } from '@/offline/sync/pullSyncCursor'

import { dietLogAPI } from '../api'
import type { DietLogItem, DietLogSyncItem } from '../types'
import { applyServerItem } from './mirrorRepository'
import type { DietLogMirrorRecord } from './types'

export const SYNC_MODULE_KEY = 'dietLog'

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

async function applyItem(item: DietLogSyncItem): Promise<ApplyItemOutcome> {
  return applyServerItem(item.client_uuid, item.deleted_at, async () => toMirrorRecord(item))
}

const pagedPullSync = createPagedPullSync<DietLogSyncItem>({
  metaKey: SYNC_MODULE_KEY,
  // 包一層箭頭函式，不要直接傳 dietLogAPI.sync：避免 module 載入當下就讀取屬性值，見
  // body-metric/offline/pullSync.ts 同一處的說明。
  fetchPage: (params) => dietLogAPI.sync(params),
  applyItem,
})

/** 依游標分頁抓到抓完為止；一萬筆的首次同步跟 0 筆的例行檢查是同一套邏輯 */
export const syncFromServer = pagedPullSync.syncFromServer
