/**
 * Pull sync：把伺服器上有異動的食物（所有 Public + 自己的 Private，含已刪除）分頁抓回來，
 * 寫進本地目錄快取。實作已收斂進 catalogStack.ts（見該檔案開頭說明）。
 */
import { foodCatalogStack } from './catalogStack'

export const SYNC_MODULE_KEY = foodCatalogStack.syncModuleKey
export const syncFromServer = foodCatalogStack.syncFromServer
/** A4 舊裝置補漏用：忽略目前游標，強制整輪重拉一次 */
export const runFullResync = foodCatalogStack.runFullResync
/** 目前這輪 pull 的進度；首次全量同步（多頁）時供 UI 顯示，沒在同步為 null */
export const syncProgress = foodCatalogStack.syncProgress
