/**
 * 純函式版的 push queue 邏輯，供 `useFoodCatalogSync` 這個 composable 使用，也直接供 DietLog
 * 離線建立案例 B（手打自訂食物尚未推送）呼叫 `resolveFoodServerId` 解析 server id，不需要另外
 * 掛載一個 composable 實例。實作已收斂進 catalogStack.ts（見該檔案開頭說明）。
 */
import type { CatalogPushOutcome } from '@/offline/mirror/createCatalogOfflineStack'
import { foodCatalogStack } from './catalogStack'

export type FoodPushOutcome = CatalogPushOutcome

export const pushFoodDraft = foodCatalogStack.pushDraft

/**
 * 確保某筆本地食物已經有 serverId：已經有（synced，或案例 A 直接引用的公開/私人食物）就直接
 * 回傳；還沒有（案例 B、尚未推送的自訂食物）就立刻同步推送一次，成功才回傳新 id。
 * 供 DietLog 離線建立時解析 `food_item_id`。
 */
export const resolveFoodServerId = foodCatalogStack.resolveServerId

/** food_item_id > 0：真正的伺服器 id；< 0：本機合成 id，反查目錄快取取得整筆食物 */
export const resolveFoodByNumericId = foodCatalogStack.resolveByNumericId

/** 線上直送前確保 food_item_id 是真正的伺服器 id，供 DietLog 使用 */
export const resolveOnlineFoodItemId = foodCatalogStack.resolveOnlineNumericId

/** 依序推送所有待送出的自訂食物；遇到斷線就整批中止，其餘留給下次 syncNow 重試 */
export const pushAllPendingFood = foodCatalogStack.pushAllPending
