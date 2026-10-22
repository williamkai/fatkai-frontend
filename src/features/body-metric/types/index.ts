import type { components } from '@/core/types/generated/openapi'
import type { BodyMetricSyncStatus } from '../offline/types'

export type BodyGoalType = 'cut' | 'maintain' | 'bulk'

export const GOAL_TYPE_LABEL: Record<BodyGoalType, string> = {
  cut: '減脂',
  maintain: '維持',
  bulk: '增肌',
}

/** 活動量等級（對齊後端 activity_level，BMR→TDEE 係數依此換算）。
 *  型別來自後端 OpenAPI；後端新增或移除等級時，下方常數的 satisfies 與 Record<ActivityLevel, …> 會直接報錯 */
export type ActivityLevel = components['schemas']['ActivityLevel']

export const ActivityLevel = {
  SEDENTARY: 'sedentary',
  LIGHT: 'light',
  MODERATE: 'moderate',
  ACTIVE: 'active',
  VERY_ACTIVE: 'very_active',
} as const satisfies Record<string, ActivityLevel>

export type ViewMode = 'week' | 'month' | 'custom'

/** 回應型別由後端 OpenAPI 自動產生（`npm run gen:api-types`），後端欄位異動時型別檢查會直接報錯 */
type Schemas = components['schemas']

export type BodyMetricItem = Schemas['BodyMetricRead']

/** `GET /v1/body-metrics/sync` 專用：多帶 deleted_at，非 null 代表這筆已被刪除 */
export type BodyMetricSyncItem = Schemas['BodyMetricSyncRead']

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
  /** 線上建立與離線降級共用同一 UUID，讓後端以 client_uuid 冪等吸收回應遺失後的重送 */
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
