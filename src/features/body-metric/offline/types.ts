import type { ActivityLevel } from '@/features/body-metric/types'
import type { BodyGoalType } from '@/features/user/types'

/**
 * `synced` 是本地鏡像（`docs/local-mirror-sync-design.md`）新增的終態：這筆紀錄目前跟伺服器一致，
 * 不是待推送草稿，只是留在本機鏡像裡供離線瀏覽。
 * `blocked` 則是 v0 pilot 就有的必要延伸：403（未開通模組）時必須停止自動重試，
 * 需要一個終態標記，供 UI 顯示並提供手動重試入口。
 */
export type BodyMetricSyncStatus =
  | 'synced'
  | 'pending_create'
  | 'pending_update'
  | 'pending_delete'
  | 'conflict'
  | 'blocked'

/**
 * 本機草稿的可編輯欄位。
 * `height`/`activityLevel` 型別上允許 null，是為了「線上送出當下連線失敗才降級存本機」這條路徑
 * （該情境沿用線上表單本來就允許的可選欄位，不會事後追加必填）；
 * 使用者主動選擇離線／關閉同步時的必填驗證由 `BodyMetricFormDialog.vue` 在表單層把關。
 */
export interface OfflineBodyMetricInput {
  recordDate: string
  weight: number
  height: number | null
  bodyFat: number | null
  activityLevel: ActivityLevel | null
}

/**
 * Dexie `body_metric_mirror` 表的 row 形狀——本地鏡像，永久保留，不是只存待同步草稿。
 * `syncStatus: 'synced'` 代表這筆是 Pull sync 從伺服器抓回來、或 push 成功後轉正的紀錄，
 * `goalType`/`calorieOffset` 此時是伺服器回傳的權威快照；其餘 `pending_*`/`conflict`/`blocked`
 * 狀態則沿用 v0 pilot 的離線草稿語意，`goalType`/`calorieOffset` 為 null 時由 UI 端用
 * profile 快照算出的中性預設值頂替顯示（見 `useBodyMetricPage.ts` 的 `FALLBACK_GOAL_TYPE`）。
 */
export interface BodyMetricMirrorRecord {
  clientUuid: string
  serverId: number | null
  recordDate: string
  weight: number
  height: number | null
  bodyFat: number | null
  activityLevel: ActivityLevel | null
  bmr: number | null
  tdee: number | null
  targetCalories: number | null
  goalType: BodyGoalType | null
  calorieOffset: number | null
  syncStatus: BodyMetricSyncStatus
  /** 本機版本：每次使用者意圖造成的本機寫入 +1，供推送／線上回應做 compare-and-set（見 offline/mirror/mirrorRevision.ts）；舊資料無此欄位視為 0 */
  localRevision?: number
}
