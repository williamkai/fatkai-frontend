import type { MealType } from '../types'

export type DietLogSyncStatus =
  | 'synced'
  | 'pending_create'
  | 'pending_update'
  | 'pending_delete'
  | 'conflict'
  | 'blocked'

/**
 * 離線建立飲食紀錄時，食物引用剛好只有以下兩種情況之一（見 local-mirror-sync-design.zh-TW.md §5，
 * 已對照後端 `_fork_food` 驗算過）：
 * - 案例 A：離線挑選既有公開/私人食物 → `foodServerId` 有值，`foodClientUuid` 為 null。
 *   Push 時直接用這個 id 建立 DietLog，伺服器會在建立當下自動處理 Fork，不需要另外同步食物本身。
 * - 案例 B：離線手打全新食物、沒有對應公開項目 → `foodClientUuid` 指向 food_catalog_mirror
 *   裡尚未推送的那筆自訂食物，`foodServerId` 為 null。Push 時要先確保那筆食物已經有 serverId
 *   （必要時先推送它），再用取得的 id 建立 DietLog——這是兩階段同步，不能顛倒順序。
 */
export interface OfflineDietLogInput {
  recordAt: string
  mealType: MealType
  servingCount: number
  foodServerId: number | null
  foodClientUuid: string | null
  /** 建立當下從本地食物資料複製的快照（比照後端 DietLogService._prepare_log_data 的行為） */
  snapshotFoodName: string
  snapshotBrand: string | null
  snapshotUnit: string | null
  loggedCalories: number
  loggedProtein: number
  loggedFat: number
  loggedCarbs: number
  loggedSodium: number
}

/** Dexie `diet_log_mirror` 表的 row 形狀——本地永久鏡像，同 body-metric 的鏡像設計 */
export interface DietLogMirrorRecord extends OfflineDietLogInput {
  clientUuid: string
  serverId: number | null
  syncStatus: DietLogSyncStatus
  /** 本機版本：每次使用者意圖造成的本機寫入 +1，供推送／線上回應做 compare-and-set（見 offline/mirror/mirrorRevision.ts）；舊資料無此欄位視為 0 */
  localRevision?: number
}
