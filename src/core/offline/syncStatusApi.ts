/**
 * 跨模組同步檢查點：一次取得每個已同步模組在伺服器端最新的 updated_at，
 * 供 syncOrchestrator.ts 比對本機 sync_meta 游標，決定要不要呼叫各模組既有的 syncFromServer()。
 */
import request from '@/core/http/request'
import { SystemModuleCode } from '@/core/types'

export interface SyncStatusItem {
  module: SystemModuleCode
  latest_updated_at: string | null
}

export interface SyncStatusResponse {
  modules: SyncStatusItem[]
}

export const syncStatusAPI = {
  getStatus: () => request.get<SyncStatusResponse>('/v1/sync/status'),
}
