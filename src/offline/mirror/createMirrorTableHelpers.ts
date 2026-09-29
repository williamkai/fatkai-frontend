/**
 * 10 份 offline mirror repository（body-metric/food-library/exercise-library/diet-log/
 * workout-log + finance 五個子資源）裡逐位元組相同的樣板尾端函式：查待同步列、標記狀態、
 * Pull sync／線上直送成功後整列覆蓋寫入、刪除整列。純 Dexie table 操作，不含任何業務邏輯，
 * 各 feature 只需傳自己的 table 進來即可。不強行泛化 createDraft/updateDraft/markSynced——
 * 這些函式在不同模組內嵌了不同的業務計算（BMR／營養素快照／sets 整包替換）或 server payload
 * 形狀，泛化只會增加間接層、不減少真實複雜度，一律留在各自檔案。
 */
import type { Table, UpdateSpec } from 'dexie'

import type { ApplyItemOutcome } from '@/offline/sync/pullSyncCursor'

export interface MirrorTableHelpers<T, S extends string> {
  /** 非 synced 狀態的列，供 push queue 與「待同步 N 筆」badge 使用 */
  listPending: () => Promise<T[]>
  setStatus: (clientUuid: string, syncStatus: S) => Promise<void>
  /** Pull sync／線上直送成功後直接映射寫入用：整列覆蓋，不檢查本機狀態——只給「這個 client_uuid
   *  剛被這台裝置自己打 API 打成功」的情境使用，那個 syncStatus 本來就是呼叫端剛決定好的權威值。 */
  upsertFromServer: (record: T) => Promise<void>
  removeRecord: (clientUuid: string) => Promise<void>
  /**
   * Pull sync 逐筆套用專用（見 sync/pullSyncCursor.ts 的 createPagedPullSync）：本機該筆若非 synced 狀態
   * （pending_create/pending_update/pending_delete/conflict/blocked，代表使用者有尚未上傳的
   * 本機異動），一律跳過覆寫／刪除、回傳 `'skipped-local-pending'`，避免 Pull sync（尤其是
   * A4 的舊裝置補漏整輪重拉）蓋掉還沒送出的草稿。`buildRecord` 供 Finance 反查
   * account/category 等依賴，查不到就回傳 null、視為 `'skipped-unresolved'`。
   */
  applyServerItem: (
    clientUuid: string,
    deletedAt: string | null,
    buildRecord: () => Promise<T | null>,
  ) => Promise<ApplyItemOutcome>
}

export function createMirrorTableHelpers<T extends { syncStatus: S }, S extends string>(
  table: Table<T, string>,
  syncedStatus: S,
): MirrorTableHelpers<T, S> {
  return {
    listPending: () => table.where('syncStatus').notEqual(syncedStatus).toArray(),
    setStatus: async (clientUuid, syncStatus) => {
      // Dexie 的 UpdateSpec<T> 是依 T 的實際 key path 展開的 mapped type，泛型 T 在這裡
      // 沒有具體形狀可供編譯期展開索引，只能用型別斷言告訴它這是合法的 partial update——
      // 執行期行為跟各檔案改動前手刻的 `table.update(id, { syncStatus })` 完全相同。
      // 從 pending_delete 被擋成 blocked（例如 403）時記下原本的意圖，retryBlocked 才能重送刪除而不是
      // 把刪除誤轉成更新（L-073）；轉成其他狀態時清掉標記
      const existing = await table.get(clientUuid)
      const blockedFrom =
        (syncStatus as string) === 'blocked' &&
        (existing?.syncStatus as string) === 'pending_delete'
          ? 'pending_delete'
          : undefined
      await table.update(clientUuid, { syncStatus, blockedFrom } as unknown as UpdateSpec<T>)
    },
    upsertFromServer: async (record) => {
      await table.put(record)
    },
    removeRecord: async (clientUuid) => {
      await table.delete(clientUuid)
    },
    applyServerItem: async (clientUuid, deletedAt, buildRecord) => {
      const existing = await table.get(clientUuid)
      if (existing && existing.syncStatus !== syncedStatus) {
        return 'skipped-local-pending'
      }
      if (deletedAt !== null) {
        await table.delete(clientUuid)
        return 'applied'
      }
      const record = await buildRecord()
      if (record === null) {
        return 'skipped-unresolved'
      }
      await table.put(record)
      return 'applied'
    },
  }
}
