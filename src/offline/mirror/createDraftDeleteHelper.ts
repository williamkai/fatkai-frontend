/**
 * body-metric/diet-log/workout-log 這 3 份 mirrorRepository.ts 裡逐位元組相同的 deleteDraft
 * 狀態機：從未同步過（serverId === null）的列直接整列刪除，絕不呼叫 API；已經在鏡像裡的列
 * 一律原地標記 pending_delete，等下次 push 時才真的呼叫 API 刪除。food-library/exercise-library
 * 沒有這個狀態機（目錄項目唯讀，不支援本機刪除既有/自訂項目），finance 的 delete 內嵌額外業務
 * 邏輯（transaction 回滾餘額、goal cascade），故都不套用這個 helper。
 */
import type { Table, UpdateSpec } from 'dexie'

import { nextRevision, type RevisionedRow } from '@/offline/mirror/mirrorRevision'

export function createDraftDeleteHelper<
  T extends { clientUuid: string; serverId: number | null; syncStatus: S } & RevisionedRow,
  S extends string,
>(table: Table<T, string>, pendingDeleteStatus: S): (clientUuid: string) => Promise<boolean> {
  /** 回傳這筆在本機鏡像是否存在（不存在時什麼都沒做，呼叫端不能當成已排入刪除） */
  return async function deleteDraft(clientUuid: string): Promise<boolean> {
    const existing = await table.get(clientUuid)
    if (!existing) return false
    if (existing.serverId == null) {
      await table.delete(clientUuid)
      return true
    }
    // 同 createMirrorTableHelpers.ts 的說明：泛型 T 無法讓 Dexie 的 UpdateSpec<T> 在編譯期
    // 展開索引，用型別斷言表達合法的 partial update，執行期行為不變。
    // 刪除也是使用者意圖：版本 +1，讓進行中的推送回應知道這一列已被刪除，不會把它標回 synced
    await table.update(clientUuid, {
      syncStatus: pendingDeleteStatus,
      localRevision: nextRevision(existing),
    } as unknown as UpdateSpec<T>)
    return true
  }
}
