/**
 * Pull sync：把伺服器上有異動（含已刪除）的紀錄分頁抓回來，寫進本地鏡像。整輪（所有分頁）都成功
 * 才保存完成游標，失敗保留原游標、下次整輪重試——見 offline/sync/pullSyncCursor.ts 開頭說明與
 * docs/local-mirror-sync-design.md 的「Pull sync 端點怎麼應付第一次同步資料量很大」。
 */
import { createPagedPullSync, type ApplyItemOutcome } from '@/offline/sync/pullSyncCursor'
import { bodyMetricAPI } from '../api'
import type { BodyGoalType } from '@/features/user/types'
import type { BodyMetricItem, BodyMetricSyncItem } from '../types'
import { applyServerItem } from './mirrorRepository'
import type { BodyMetricMirrorRecord } from './types'

export const SYNC_MODULE_KEY = 'bodyMetric'

/** 只用到 base item 就有的欄位，接受 BodyMetricSyncItem 或 create/update 回應的 BodyMetricItem 皆可，
 *  供 useBodyMetricPage.ts 線上直送成功後直接映射寫入本地鏡像，不用再多打一次 /sync。 */
export function toMirrorRecord(item: BodyMetricItem): BodyMetricMirrorRecord {
  return {
    clientUuid: item.client_uuid,
    serverId: item.id,
    recordDate: item.record_date,
    weight: item.weight,
    height: item.height,
    bodyFat: item.body_fat,
    activityLevel: item.activity_level,
    bmr: item.bmr,
    tdee: item.tdee,
    targetCalories: item.target_calories,
    goalType: item.goal_type as BodyGoalType,
    calorieOffset: item.calorie_offset,
    syncStatus: 'synced',
  }
}

async function applyItem(item: BodyMetricSyncItem): Promise<ApplyItemOutcome> {
  return applyServerItem(item.client_uuid, item.deleted_at, async () => toMirrorRecord(item))
}

const pagedPullSync = createPagedPullSync<BodyMetricSyncItem>({
  metaKey: SYNC_MODULE_KEY,
  // 用箭頭函式包一層、不要直接傳 bodyMetricAPI.sync：後者會在 module 載入當下就讀取屬性值，
  // 只 mock 了其他 API 物件（沒帶到 bodyMetricAPI）的測試檔案 import 這個模組時會直接炸掉；
  // 包一層維持跟舊版一樣「呼叫當下才讀取」的 lazy 特性。
  fetchPage: (params) => bodyMetricAPI.sync(params),
  applyItem,
})

/** 依游標分頁抓到抓完為止；資料量再大也是同一套邏輯，不特別區分首次或例行同步。 */
export const syncFromServer = pagedPullSync.syncFromServer
