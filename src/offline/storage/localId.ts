import type { Table } from 'dexie'

/**
 * Local-Only／Local Mirror 資料沒有真正的伺服器 id，但畫面（AccountItem.id、TransactionItem.account_id、
 * ExerciseItem.id 等）都是以 number 表示身分。這裡由 clientUuid 確定性地產生穩定的負數合成 id——
 * 同一個 clientUuid 不管在哪個 composable 算，永遠得到同一個數字，讓畫面能用數字 id 對到正確的本機資料，
 * 不需要靠陣列順序（陣列順序在不同 composable 實例間不保證一致，太脆弱）。
 * 負數是為了跟真正的伺服器 id（一律正整數）在視覺上/邏輯上明確區分。
 *
 * clientUuid 一律是 v4 UUID（前端 `crypto.randomUUID()`、後端 `uuid4`），前 48 bit 完全隨機，
 * 直接取作 id：1 萬筆資料撞號機率約五百萬分之一，且能反推回主鍵前綴走索引查詢（見 `findByLocalId`）。
 * 舊版 31-bit 字串雜湊已實際重現碰撞（NEW-ID-01），不再用於 UUID。
 *
 * 原本只有 Finance 用（`features/finance/offline/localId.ts`），健身紀錄的動作庫是第二個使用者
 * 後搬到這裡共用。
 */
const UUID_PATTERN = /^([0-9a-f]{8})-([0-9a-f]{4})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const UUID_PREFIX_SPACE = 2 ** 48

/** 非 UUID 字串（測試資料等）的 fallback：放在 UUID 範圍之外，兩種 id 不會互撞。 */
function legacyHashId(clientUuid: string): number {
  let hash = 0
  for (let i = 0; i < clientUuid.length; i += 1) {
    hash = (hash * 31 + clientUuid.charCodeAt(i)) | 0
  }
  return -(UUID_PREFIX_SPACE + (Math.abs(hash) % 2147483647) + 1)
}

export function localIdFromClientUuid(clientUuid: string): number {
  const match = UUID_PATTERN.exec(clientUuid)
  if (!match) return legacyHashId(clientUuid)
  return -(Number.parseInt(`${match[1]}${match[2]}`, 16) + 1)
}

/** UUID 產生的合成 id 反推 clientUuid 前綴（`xxxxxxxx-xxxx`）；非 UUID fallback id 回傳 null。 */
function clientUuidPrefixFromLocalId(localId: number): string | null {
  const value = -localId - 1
  if (!Number.isSafeInteger(value) || value < 0 || value >= UUID_PREFIX_SPACE) return null
  const hex = value.toString(16).padStart(12, '0')
  return `${hex.slice(0, 8)}-${hex.slice(8)}`
}

/**
 * 以合成 id 找回主鍵為 clientUuid 的本機紀錄：UUID id 走主鍵前綴索引，不必整表讀出。
 * 同一前綴有多筆（碰撞）時回傳 undefined 並記錄錯誤——寧可讓呼叫端顯示「找不到」，也不猜一筆可能錯的去改或刪。
 */
export async function findByLocalId<T extends { clientUuid: string }>(
  table: Table<T, string>,
  localId: number,
): Promise<T | undefined> {
  const prefix = clientUuidPrefixFromLocalId(localId)
  const matches = prefix
    ? await table.where(':id').startsWithIgnoreCase(prefix).toArray()
    : await table.filter((record) => localIdFromClientUuid(record.clientUuid) === localId).toArray()
  const exact = matches.filter((record) => localIdFromClientUuid(record.clientUuid) === localId)
  if (exact.length > 1) {
    console.error('[offline] 本機合成 id 碰撞，拒絕猜測對應紀錄', {
      localId,
      clientUuids: exact.map((record) => record.clientUuid),
    })
    return undefined
  }
  return exact[0]
}
