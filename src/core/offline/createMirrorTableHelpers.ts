/**
 * 10 份 offline mirror repository（body-metric/food-library/exercise-library/diet-log/
 * workout-log + finance 五個子資源）裡逐位元組相同的樣板尾端函式：查待同步列、標記狀態、
 * Pull sync／線上直送成功後整列覆蓋寫入、刪除整列。純 Dexie table 操作，不含任何業務邏輯，
 * 各 feature 只需傳自己的 table 進來即可。不強行泛化 createDraft/updateDraft/markSynced——
 * 這些函式在不同模組內嵌了不同的業務計算（BMR／營養素快照／sets 整包替換）或 server payload
 * 形狀，泛化只會增加間接層、不減少真實複雜度，一律留在各自檔案。
 */
import type { Table, UpdateSpec } from 'dexie'

export interface MirrorTableHelpers<T, S extends string> {
  /** 非 synced 狀態的列，供 push queue 與「待同步 N 筆」badge 使用 */
  listPending: () => Promise<T[]>
  setStatus: (clientUuid: string, syncStatus: S) => Promise<void>
  /** Pull sync／線上直送成功後直接映射寫入用：整列覆蓋 */
  upsertFromServer: (record: T) => Promise<void>
  removeRecord: (clientUuid: string) => Promise<void>
}

export function createMirrorTableHelpers<T extends { syncStatus: S }, S extends string>(
  table: Table<T, string>,
): MirrorTableHelpers<T, S> {
  return {
    listPending: () => table.where('syncStatus').notEqual('synced').toArray(),
    setStatus: async (clientUuid, syncStatus) => {
      // Dexie 的 UpdateSpec<T> 是依 T 的實際 key path 展開的 mapped type，泛型 T 在這裡
      // 沒有具體形狀可供編譯期展開索引，只能用型別斷言告訴它這是合法的 partial update——
      // 執行期行為跟各檔案改動前手刻的 `table.update(id, { syncStatus })` 完全相同。
      await table.update(clientUuid, { syncStatus } as unknown as UpdateSpec<T>)
    },
    upsertFromServer: async (record) => {
      await table.put(record)
    },
    removeRecord: async (clientUuid) => {
      await table.delete(clientUuid)
    },
  }
}
