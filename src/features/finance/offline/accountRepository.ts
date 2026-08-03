/**
 * `finance_account_mirror` 表的 CRUD——Local-Only 模式的帳戶資料，正常情況下永遠不會離開這台裝置。
 * v1 範圍不含帳戶階層（parent/child、分割撥款）與預設繳款帳戶——這些是進階功能，見功能文件的已知限制。
 */
import { offlineDb } from '@/core/offline/db'

import type { FinanceAccountMirrorRecord, OfflineAccountInput } from './types'

export async function listAccounts(): Promise<FinanceAccountMirrorRecord[]> {
  return offlineDb.financeAccountMirror.toArray()
}

export async function getByClientUuid(
  clientUuid: string,
): Promise<FinanceAccountMirrorRecord | undefined> {
  return offlineDb.financeAccountMirror.get(clientUuid)
}

/** 依伺服器 id 反查本地帳戶——供 Goal 的 linked_account_id 解析 pull-sync 用 */
export async function getByServerId(
  serverId: number,
): Promise<FinanceAccountMirrorRecord | undefined> {
  return offlineDb.financeAccountMirror.where('serverId').equals(serverId).first()
}

export async function nameExists(name: string, excludeClientUuid?: string): Promise<boolean> {
  const all = await listAccounts()
  return all.some((a) => a.name === name && a.clientUuid !== excludeClientUuid)
}

export async function listPending(): Promise<FinanceAccountMirrorRecord[]> {
  return offlineDb.financeAccountMirror.where('syncStatus').notEqual('synced').toArray()
}

export async function setStatus(
  clientUuid: string,
  syncStatus: FinanceAccountMirrorRecord['syncStatus'],
): Promise<void> {
  await offlineDb.financeAccountMirror.update(clientUuid, { syncStatus })
}

/** Push 成功後：原地把這筆標成 synced，帶入伺服器 id，不刪除——鏡像要永久留著 */
export async function markSynced(clientUuid: string, serverId: number): Promise<void> {
  await offlineDb.financeAccountMirror.update(clientUuid, { serverId, syncStatus: 'synced' })
}

/** Pull sync／線上直送成功後直接映射寫入用：整列覆蓋，不動 syncStatus 判斷邏輯（呼叫端已決定好） */
export async function upsertFromServer(record: FinanceAccountMirrorRecord): Promise<void> {
  await offlineDb.financeAccountMirror.put(record)
}

export async function removeRecord(clientUuid: string): Promise<void> {
  await offlineDb.financeAccountMirror.delete(clientUuid)
}

/** 已經有 serverId（同步過）的欄位更新才標記 pending_update；還沒同步過就維持 pending_create，
 *  比照 body-metric/offline/mirrorRepository.ts 的 updateDraft 判斷邏輯。 */
function nextSyncStatus(
  existing: FinanceAccountMirrorRecord,
): FinanceAccountMirrorRecord['syncStatus'] {
  return existing.serverId == null ? 'pending_create' : 'pending_update'
}

export async function createAccount(
  input: OfflineAccountInput,
): Promise<FinanceAccountMirrorRecord> {
  const record: FinanceAccountMirrorRecord = {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    currentBalance: input.initialBalance,
    isClosed: false,
    syncStatus: 'pending_create',
    ...input,
  }
  await offlineDb.financeAccountMirror.put(record)
  return record
}

export async function updateAccount(
  clientUuid: string,
  patch: {
    name?: string
    note?: string | null
    creditCardSettings?: OfflineAccountInput['creditCardSettings']
  },
): Promise<FinanceAccountMirrorRecord | null> {
  const existing = await getByClientUuid(clientUuid)
  if (!existing) return null
  const updated: FinanceAccountMirrorRecord = {
    ...existing,
    name: patch.name ?? existing.name,
    note: patch.note !== undefined ? patch.note : existing.note,
    creditCardSettings:
      patch.creditCardSettings !== undefined
        ? patch.creditCardSettings
        : existing.creditCardSettings,
    syncStatus: nextSyncStatus(existing),
  }
  await offlineDb.financeAccountMirror.put(updated)
  return updated
}

export async function setBalance(clientUuid: string, currentBalance: number): Promise<void> {
  await offlineDb.financeAccountMirror.update(clientUuid, { currentBalance })
}

export async function closeAccount(clientUuid: string): Promise<void> {
  const existing = await getByClientUuid(clientUuid)
  if (!existing) return
  await offlineDb.financeAccountMirror.update(clientUuid, {
    isClosed: true,
    syncStatus: nextSyncStatus(existing),
  })
}

export async function reactivateAccount(clientUuid: string): Promise<void> {
  const existing = await getByClientUuid(clientUuid)
  if (!existing) return
  await offlineDb.financeAccountMirror.update(clientUuid, {
    isClosed: false,
    syncStatus: nextSyncStatus(existing),
  })
}

/** Close 線上直送成功後直接更新本地鏡像用：只改 isClosed，不動 syncStatus——這筆剛打過 API 成功，
 *  本來就是 synced，不該被標成 pending_update 而被推送佇列重新送出一次（close 端點不是一般欄位更新）。 */
export async function setClosedFromServer(clientUuid: string, isClosed: boolean): Promise<void> {
  await offlineDb.financeAccountMirror.update(clientUuid, { isClosed })
}
