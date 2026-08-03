/**
 * Pull sync：把伺服器上有異動（含已刪除）的紀錄分頁抓回來，寫進本地鏡像。
 * 每抓完一頁就把游標往前推進並寫進 syncMeta，中途失敗下次可以從上一頁抓完的地方接著抓，
 * 不必每次都從頭全撈——見 docs/local-mirror-sync-design.md 的「Pull sync 端點怎麼應付
 * 第一次同步資料量很大」。
 */
import { offlineDb } from '@/core/offline/db'
import { bodyMetricAPI } from '../api'
import type { BodyGoalType } from '@/features/user/types'
import type { BodyMetricItem, BodyMetricSyncItem } from '../types'
import { upsertFromServer } from './mirrorRepository'
import type { BodyMetricMirrorRecord } from './types'

export const SYNC_MODULE_KEY = 'bodyMetric'
const PER_PAGE = 100

async function readCursor(): Promise<string | null> {
  const meta = await offlineDb.syncMeta.get(SYNC_MODULE_KEY)
  return meta?.lastSyncedAt ?? null
}

async function writeCursor(lastSyncedAt: string): Promise<void> {
  await offlineDb.syncMeta.put({ module: SYNC_MODULE_KEY, lastSyncedAt })
}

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

/** 一頁的處理結果：這頁裡最新的 updated_at（用來推進游標），以及是不是已經抓到最後一頁 */
async function applyPage(items: BodyMetricSyncItem[]): Promise<string | null> {
  let latest: string | null = null
  for (const item of items) {
    if (item.deleted_at) {
      await offlineDb.bodyMetricMirror.delete(item.client_uuid)
    } else {
      await upsertFromServer(toMirrorRecord(item))
    }
    if (latest === null || item.updated_at > latest) {
      latest = item.updated_at
    }
  }
  return latest
}

/** 依游標分頁抓到抓完為止；資料量再大也是同一套邏輯，不特別區分首次或例行同步。 */
export async function syncFromServer(): Promise<void> {
  const since = (await readCursor()) ?? undefined
  let page = 1

  for (;;) {
    const res = await bodyMetricAPI.sync({ since, page, per_page: PER_PAGE })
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
