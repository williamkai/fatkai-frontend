import type { BodyGoalType } from '@/features/user/types'
import type { BodyMetricSyncStatus } from '../offline/types'

/** 活動量等級（對齊後端 activity_level，BMR→TDEE 係數依此換算） */
export enum ActivityLevel {
  SEDENTARY = 'sedentary',
  LIGHT = 'light',
  MODERATE = 'moderate',
  ACTIVE = 'active',
  VERY_ACTIVE = 'very_active',
}

export type ViewMode = 'week' | 'month' | 'custom'

export interface BodyMetricItem {
  id: number
  /** 每筆紀錄的穩定身分，不管線上線下建立都保證有（見 SyncUUIDMixin），本地鏡像拿它當主鍵 */
  client_uuid: string
  record_date: string
  weight: number
  height: number | null
  body_fat: number | null
  activity_level: ActivityLevel | null
  bmr: number | null
  tdee: number | null
  goal_type: BodyGoalType
  calorie_offset: number
  target_calories: number | null
  /** 供 Pull sync 判斷「有沒有更新」的游標欄位 */
  updated_at: string
}

/** `GET /v1/body-metrics/sync` 專用：多帶 deleted_at，非 null 代表這筆已被刪除 */
export interface BodyMetricSyncItem extends BodyMetricItem {
  deleted_at: string | null
}

export interface BodyMetricSyncParams {
  /** 上次同步游標（ISO 時間字串）；省略代表本機尚無鏡像，取全部歷史 */
  since?: string
  /** keyset 游標：與 since 併用，取 (updated_at, id) 大於此組合的資料（忽略 page） */
  after_id?: number
  page?: number
  per_page?: number
}

export interface CreateBodyMetricData {
  record_date?: string
  weight: number
  height?: number | null
  body_fat?: number | null
  activity_level?: ActivityLevel
  /** 僅離線 push queue 送出時提供，供後端做 client_uuid 冪等建立；線上路徑不送此欄位 */
  client_uuid?: string
}

/**
 * 本地鏡像每一列轉成畫面顯示用的項目。每一列都來自 `body_metric_mirror`（Pull sync 抓回來的，
 * 或本機建立/編輯的），所以 `clientUuid`/`syncStatus` 一定有值，不再有「伺服器紀錄、沒有草稿」
 * 這種第三種情況。
 */
export interface BodyMetricListEntry {
  /** v-for 用的穩定 key，就是 clientUuid */
  key: string
  item: BodyMetricItem
  clientUuid: string
  syncStatus: BodyMetricSyncStatus
}

export interface UpdateBodyMetricData {
  weight?: number
  height?: number | null
  body_fat?: number | null
  activity_level?: ActivityLevel
}

export interface BodyMetricQueryParams {
  start_date?: string
  end_date?: string
  page?: number
  per_page?: number
}

export interface BodyMetricLatestParams {
  as_of_date?: string
}
