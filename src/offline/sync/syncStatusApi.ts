/**
 * 跨模組同步檢查點：一次取得每個已同步模組在伺服器端最新的 updated_at，
 * 供 syncOrchestrator.ts 比對本機 sync_meta 游標，決定要不要呼叫各模組既有的 syncFromServer()。
 */
import request from '@/core/http/request'
import { SystemModuleCode } from '@/core/types'

/** 單一子資源（例如 Finance 底下的帳戶/分類/預算/目標/交易）各自的同步檢查點 */
export interface SyncStatusSubItem {
  key: string
  latest_updated_at: string | null
}

export interface SyncStatusItem {
  module: SystemModuleCode
  latest_updated_at: string | null
  /** 只有 Finance 這種一個 module code 對應多張表的模組才會有值，其餘模組固定 null/undefined，
   *  syncOrchestrator.ts 退回用上面的 latest_updated_at 判斷 */
  sub_items?: SyncStatusSubItem[] | null
}

export interface SyncStatusResponse {
  modules: SyncStatusItem[]
}

export const syncStatusAPI = {
  getStatus: () => request.get<SyncStatusResponse>('/v1/sync/status'),
}
