/**
 * 全站唯一的 Dexie（IndexedDB）實例。Dexie 慣例是單一 db 檔集中宣告所有表的 schema
 * 版本，之後 Note／WorkoutSession／DietLog 等 pilot 加表時，在這裡 `version(n+1)` 累加即可。
 *
 * Row 型別以 `import type` 從各 feature 引入——僅型別、零執行期耦合，是 core 唯一
 * 允許的對 feature 反向依賴，用來讓 Dexie table 保有型別推斷。
 */
import Dexie, { type Table } from 'dexie'

import type { BodyMetricMirrorRecord } from '@/features/body-metric/offline/types'

/** `profile_snapshot` 表的 row 形狀：僅供離線計算使用的 4 個唯讀欄位快取 */
export interface ProfileSnapshotRecord {
  userUuid: string
  gender: 'M' | 'F' | 'O' | null
  birthday: string | null
  goalType: string | null
  calorieOffset: number | null
}

/** `sync_meta` 表的 row 形狀：每個 Cloud-Synced 模組各自的 Pull sync 游標 */
export interface SyncMetaRecord {
  module: string
  lastSyncedAt: string | null
}

export class AppOfflineDatabase extends Dexie {
  profileSnapshot!: Table<ProfileSnapshotRecord, string>
  bodyMetricMirror!: Table<BodyMetricMirrorRecord, string>
  syncMeta!: Table<SyncMetaRecord, string>

  constructor() {
    super('williamkai-offline')
    // v1 的 body_metric_drafts 只存待同步草稿、同步成功就砍掉——local-mirror-sync-design.md
    // 定案要改成本地永久鏡像（含已同步紀錄），v0 pilot 未發布、無使用者資料需要遷移，直接砍表換新表。
    this.version(1).stores({
      profile_snapshot: 'userUuid',
      body_metric_drafts: 'clientUuid, syncStatus, recordDate',
    })
    this.version(2).stores({
      profile_snapshot: 'userUuid',
      body_metric_drafts: null,
      body_metric_mirror: 'clientUuid, serverId, syncStatus, recordDate',
      sync_meta: 'module',
    })
    this.profileSnapshot = this.table('profile_snapshot')
    this.bodyMetricMirror = this.table('body_metric_mirror')
    this.syncMeta = this.table('sync_meta')
  }
}

export const offlineDb = new AppOfflineDatabase()
