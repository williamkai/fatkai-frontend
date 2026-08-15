/**
 * Pull sync：把伺服器上有異動的食物（所有 Public + 自己的 Private，含已刪除）分頁抓回來，
 * 寫進本地目錄快取。實作已收斂進 catalogStack.ts（見該檔案開頭說明）。
 */
import { foodCatalogStack } from './catalogStack'

export const SYNC_MODULE_KEY = foodCatalogStack.syncModuleKey
export const syncFromServer = foodCatalogStack.syncFromServer
