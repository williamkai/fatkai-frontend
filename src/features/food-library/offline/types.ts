/**
 * `synced` 涵蓋兩種來源：Pull sync 從伺服器抓回來的（公開 wiki 項目、或自己的私人/Fork），
 * 以及本機手打自訂食物 push 成功後轉正的列。`pending_create` 只會發生在離線手打自訂食物
 * （案例 B，見 local-mirror-sync-design.zh-TW.md §5）——離線挑選既有公開/私人食物（案例 A）
 * 不需要在這張表新增任何列，直接用挑選到的 serverId 建立 DietLog/WorkoutSet 即可，
 * 伺服器會在建立當下自動處理 Fork。目錄快取本身不支援本機編輯/刪除既有食物（wiki 編輯
 * 不在本次離線功能範圍內），所以沒有 pending_update/pending_delete。
 */
export type FoodCatalogSyncStatus = 'synced' | 'pending_create' | 'conflict' | 'blocked'

/** 離線手打自訂食物的輸入欄位（案例 B）；比照線上 CreateFoodData，一律建立為公開項目 */
export interface OfflineFoodInput {
  name: string
  brand: string | null
  description: string | null
  servingAmount: number
  servingUnit: string
  totalServings: number
  calories: number
  protein: number
  fat: number
  carbohydrates: number
  saturatedFat: number | null
  transFat: number | null
  sugar: number | null
  fiber: number | null
  sodium: number | null
}

/**
 * Dexie `food_catalog_mirror` 表的 row 形狀——本地食物目錄快取，同時身兼「離線手打自訂食物」
 * 的 push queue。`clientUuid` 是每一列從建立那一刻就有、永遠不變的身分（不管是伺服器食物的
 * client_uuid，還是本機新建立時生成的），`serverId` 為 null 代表這筆是離線手打、尚未推上去。
 */
export interface FoodCatalogMirrorRecord extends OfflineFoodInput {
  clientUuid: string
  serverId: number | null
  isPublic: boolean
  creatorId: number | null
  parentId: number | null
  imageUrl: string | null
  syncStatus: FoodCatalogSyncStatus
}
