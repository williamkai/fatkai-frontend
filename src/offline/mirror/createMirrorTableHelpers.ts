/**
 * 10 份 offline mirror repository（body-metric/food-library/exercise-library/diet-log/
 * workout-log + finance 五個子資源）裡逐位元組相同的樣板尾端函式：查待同步列、標記狀態、
 * Pull sync／線上直送成功後整列覆蓋寫入、刪除整列。純 Dexie table 操作，不含任何業務邏輯，
 * 各 feature 只需傳自己的 table 進來即可。不強行泛化 createDraft/updateDraft/markSynced——
 * 這些函式在不同模組內嵌了不同的業務計算（BMR／營養素快照／sets 整包替換）或 server payload
 * 形狀，泛化只會增加間接層、不減少真實複雜度，一律留在各自檔案。
 */
import type { Table, UpdateSpec } from 'dexie'

import { currentRevision, nextRevision, type RevisionedRow } from '@/offline/mirror/mirrorRevision'
import type { ApplyItemOutcome } from '@/offline/sync/pullSyncCursor'

/** 被伺服器拒絕、需要使用者介入的本機狀態（各模組共用這兩個字面值） */
const USER_ACTION_STATUSES: ReadonlySet<string> = new Set(['conflict', 'blocked'])

/** compare-and-set 的結果：applied＝已寫入；superseded＝等待期間這一列又被改過，未覆寫；gone＝這一列已不存在 */
export type RevisionWriteOutcome = 'applied' | 'superseded' | 'gone'

export interface MirrorTableHelpers<T, S extends string> {
  /** 非 synced 狀態的列，供 push queue 與「待同步 N 筆」badge 使用 */
  listPending: () => Promise<T[]>
  setStatus: (clientUuid: string, syncStatus: S) => Promise<void>
  /** Pull sync／線上直送成功後直接映射寫入用：整列覆蓋，不檢查本機狀態——只給「這個 client_uuid
   *  剛被這台裝置自己打 API 打成功」的情境使用，那個 syncStatus 本來就是呼叫端剛決定好的權威值。 */
  upsertFromServer: (record: T) => Promise<void>
  removeRecord: (clientUuid: string) => Promise<void>
  /**
   * 線上直送（不經草稿）開始前呼叫：把這一列的 localRevision +1 並回傳新版本，作為這次請求的「版本憑證」。
   * 同一列之後又有別的本機寫入或線上請求時版本會再前進，舊請求的回應就會被 applyIfCurrent 判為過期。
   * 這一列不存在（例如只存在於伺服器、尚未進本機鏡像）回傳 null。
   */
  beginMutation: (clientUuid: string) => Promise<number | null>
  /**
   * 線上直送成功後寫回伺服器回應：只在版本仍是 beginMutation 回傳的值時才整列覆蓋（並保留該版本），
   * 版本已前進（等待期間又編輯／刪除）或列已不存在就不寫，避免延遲回應把較新的狀態蓋掉或讓已刪除的列復活。
   */
  applyIfCurrent: (clientUuid: string, revision: number, record: T) => Promise<RevisionWriteOutcome>
  /**
   * 推送成功後標記同步，以送出當下的草稿快照做 compare-and-set：版本相符才套用 `serverPatch` 並標成
   * `syncedStatus`；版本已前進代表等待期間使用者又改過，只帶入 `idPatch`（伺服器 id 等身分欄位），
   * 保留較新的本機內容，狀態交給呼叫端決定的 `supersededStatus`（通常是 pending_update 或維持 pending_delete）。
   */
  markSyncedIfRevisionUnchanged: (
    pushed: T,
    serverPatch: Partial<T>,
    options: { idPatch: Partial<T>; supersededStatus: (current: T) => S },
  ) => Promise<RevisionWriteOutcome>
  /**
   * Pull sync 逐筆套用專用（見 sync/pullSyncCursor.ts 的 createPagedPullSync）：本機該筆若非 synced 狀態
   * （pending_create/pending_update/pending_delete/conflict/blocked，代表使用者有尚未上傳的
   * 本機異動），一律跳過覆寫／刪除，避免 Pull sync（尤其是 A4 的舊裝置補漏整輪重拉）蓋掉還沒送出
   * 的草稿。等待自動送出的 pending_* 回傳 `'skipped-local-pending'`（擋住游標，下輪重試）；被伺服器
   * 拒絕、待使用者處理的 conflict／blocked 回傳 `'skipped-local-conflict'`（不擋游標，S7）。`buildRecord` 供 Finance 反查
   * account/category 等依賴，查不到就回傳 null、視為 `'skipped-unresolved'`。
   */
  applyServerItem: (
    clientUuid: string,
    deletedAt: string | null,
    buildRecord: () => Promise<T | null>,
  ) => Promise<ApplyItemOutcome>
}

export function createMirrorTableHelpers<
  T extends { syncStatus: S } & RevisionedRow,
  S extends string,
>(table: Table<T, string>, syncedStatus: S): MirrorTableHelpers<T, S> {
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
    beginMutation: (clientUuid) =>
      table.db.transaction('rw', table, async () => {
        const existing = await table.get(clientUuid)
        if (!existing) return null
        const revision = nextRevision(existing)
        await table.update(clientUuid, { localRevision: revision } as unknown as UpdateSpec<T>)
        return revision
      }),
    applyIfCurrent: (clientUuid, revision, record) =>
      table.db.transaction('rw', table, async (): Promise<RevisionWriteOutcome> => {
        const current = await table.get(clientUuid)
        if (!current) return 'gone'
        if (currentRevision(current) !== revision) return 'superseded'
        await table.put({ ...record, localRevision: revision })
        return 'applied'
      }),
    markSyncedIfRevisionUnchanged: (pushed, serverPatch, options) =>
      table.db.transaction('rw', table, async (): Promise<RevisionWriteOutcome> => {
        const clientUuid = (pushed as unknown as { clientUuid: string }).clientUuid
        const current = await table.get(clientUuid)
        if (!current) return 'gone'
        if (currentRevision(current) !== currentRevision(pushed)) {
          await table.update(clientUuid, {
            ...options.idPatch,
            syncStatus: options.supersededStatus(current),
          } as unknown as UpdateSpec<T>)
          return 'superseded'
        }
        await table.update(clientUuid, {
          ...serverPatch,
          syncStatus: syncedStatus,
        } as unknown as UpdateSpec<T>)
        return 'applied'
      }),
    applyServerItem: async (clientUuid, deletedAt, buildRecord) => {
      const existing = await table.get(clientUuid)
      if (existing && existing.syncStatus !== syncedStatus) {
        // conflict／blocked 是被伺服器拒絕、等使用者處理的狀態，不是暫時的待送出：回報不同結果，
        // 讓游標不被這一筆卡住（S7）；本機內容一樣不覆寫
        return USER_ACTION_STATUSES.has(existing.syncStatus)
          ? 'skipped-local-conflict'
          : 'skipped-local-pending'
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
