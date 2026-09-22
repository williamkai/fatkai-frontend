/**
 * Pull sync：把伺服器上有異動的動作（所有 Public + 自己的 Private，含已刪除）分頁抓回來，
 * 寫進本地目錄快取。實作已收斂進 catalogStack.ts（見該檔案開頭說明）。
 */
import { exerciseCatalogStack } from './catalogStack'

export const SYNC_MODULE_KEY = exerciseCatalogStack.syncModuleKey
export const syncFromServer = exerciseCatalogStack.syncFromServer
/** A4 舊裝置補漏用：忽略目前游標，強制整輪重拉一次 */
export const runFullResync = exerciseCatalogStack.runFullResync
