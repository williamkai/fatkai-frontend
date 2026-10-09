import type { FoodVendorBrief } from '../types'

/**
 * `synced` 涵蓋兩種來源：Pull sync 從伺服器抓回來的（公開 wiki 項目、或自己的私人/Fork），
 * 以及本機手打自訂食物 push 成功後轉正的列。`pending_create` 只會發生在離線手打自訂食物
 * （案例 B，見 local-mirror-sync-design.zh-TW.md §5）——離線挑選既有公開/私人食物（案例 A）
 * 不需要在這張表新增任何列，直接用挑選到的 serverId 建立 DietLog/WorkoutSet 即可，
 * 伺服器會在建立當下自動處理 Fork。編輯既有項目一律走線上（synced 項目本質是共筆 wiki 內容，
 * 見 useFoodLibraryPage.ts::submitForm）或本機草稿直接改欄位（pending_create，見
 * mirrorRepository.ts::updateLocalFields），不透過 syncStatus 表達，所以沒有
 * pending_update/pending_delete 狀態。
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
  /** 廠商名稱隨食物內嵌存放，離線顯示不必再查廠商表；vendors 與 vendorIds 由 vendors 推得 */
  vendors: FoodVendorBrief[]
  categoryId: number | null
  categoryName: string | null
  caffeine: number | null
  /** `null` = 未知；`[]` = 確認沒有 */
  allergens: string[] | null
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
  /** 後端算好的來源顯示文字；本機草稿沒有（null） */
  sourceLabel?: string | null
  manufacturer?: string | null
  syncStatus: FoodCatalogSyncStatus
  /** 本機版本：每次使用者意圖造成的本機寫入 +1，供推送／線上回應做 compare-and-set（見 offline/mirror/mirrorRevision.ts）；舊資料無此欄位視為 0 */
  localRevision?: number
  /** 供本機優先模式排序（最近更新）用；pull sync 寫入伺服器權威值，本機新建/編輯寫入操作當下的
   *  時間。舊資料（本次上線前就存在、還沒被下一次 pull/push/patch 覆蓋過）可能缺這個欄位，
   *  排序時當最舊處理，見 useFoodLibraryPage.ts 的排序邏輯。 */
  updatedAt: string
}

/**
 * Dexie `food_vendor_mirror`／`food_category_mirror`：廠商與分類清單鏡像，只供下拉選單與篩選使用
 * （食物顯示用內嵌的 vendors／category_name）。沒有同步游標，連線同步時整份重抓、整份取代。
 */
export interface FoodVendorMirrorRecord {
  id: number
  code: string
  name: string
  channel: string
  channelLabel: string
  sortOrder: number
}

export interface FoodCategoryMirrorRecord {
  id: number
  code: string
  name: string
  sortOrder: number
}

/** Dexie `food_option_mirror`：過敏原／通路的中文標籤（`GET /v1/options/` 的 nutrition），整份取代 */
export interface FoodOptionMirrorRecord {
  kind: 'allergens' | 'vendor_channels'
  items: { value: string; label: string }[]
}
