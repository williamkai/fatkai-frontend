/**
 * `finance_account_mirror` 表的 CRUD——Local-Only 模式的帳戶資料，正常情況下永遠不會離開這台裝置。
 * v1 範圍不含帳戶階層（parent/child、分割撥款）與預設繳款帳戶——這些是進階功能，見功能文件的已知限制。
 */
import { offlineDb } from '@/offline/storage/db'
import { findByLocalId } from '@/offline/storage/localId'
import {
  createMirrorTableHelpers,
  type RevisionWriteOutcome,
} from '@/offline/mirror/createMirrorTableHelpers'
import { nextRevision } from '@/offline/mirror/mirrorRevision'

import type {
  FinanceAccountMirrorRecord,
  FinanceAccountSyncStatus,
  OfflineAccountInput,
} from './types'

const tableHelpers = createMirrorTableHelpers<FinanceAccountMirrorRecord, FinanceAccountSyncStatus>(
  offlineDb.financeAccountMirror,
  'synced',
)

/** 線上直送更新的版本憑證與回應寫回（見 offline/mirror/onlineMutation.ts） */
export const mirrorTable = tableHelpers

export async function listAccounts(): Promise<FinanceAccountMirrorRecord[]> {
  return offlineDb.financeAccountMirror.toArray()
}

/** 畫面用的本機合成 id（見 localIdFromClientUuid）反查紀錄，走 clientUuid 主鍵索引 */
export async function getByLocalId(
  localId: number,
): Promise<FinanceAccountMirrorRecord | undefined> {
  return findByLocalId(offlineDb.financeAccountMirror, localId)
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

/** 比照後端 name_exists：只跟未封存的帳戶比對，已封存帳戶的名稱可以重複使用 */
export async function nameExists(name: string, excludeClientUuid?: string): Promise<boolean> {
  const all = await listAccounts()
  return all.some((a) => !a.isClosed && a.name === name && a.clientUuid !== excludeClientUuid)
}

export const listPending = tableHelpers.listPending

export const setStatus = tableHelpers.setStatus

/**
 * Push 成功後：原地把這筆標成 synced，帶入伺服器 id，不刪除——鏡像要永久留著。
 * 以送出當下的草稿做 compare-and-set：等待 API 期間使用者又改名、改設定或封存，
 * 只帶入 serverId，保留較新的本機內容與待送出的封存動作，狀態回到 pending_update 下一輪再送。
 */
export function markSyncedIfUnchanged(
  pushed: FinanceAccountMirrorRecord,
  serverId: number,
): Promise<RevisionWriteOutcome> {
  return tableHelpers.markSyncedIfRevisionUnchanged(
    pushed,
    { serverId, pendingClosedAction: null },
    {
      idPatch: { serverId },
      supersededStatus: () => 'pending_update',
    },
  )
}

/** 建立成功但還有待送出的封存：先記下伺服器 id，維持 pending_update，等交易等依賴推完再呼叫 /close */
export async function markCreatedPendingClose(clientUuid: string, serverId: number): Promise<void> {
  await offlineDb.financeAccountMirror.update(clientUuid, {
    serverId,
    syncStatus: 'pending_update',
  })
}

/** 待送出 /close 的帳戶（已有伺服器 id、沒被標成 blocked） */
export async function listPendingClosures(): Promise<
  (FinanceAccountMirrorRecord & { serverId: number })[]
> {
  const pending = await listPending()
  return pending.filter(
    (record): record is FinanceAccountMirrorRecord & { serverId: number } =>
      record.pendingClosedAction === 'close' &&
      record.serverId != null &&
      record.syncStatus !== 'blocked',
  )
}

/** Pull sync／線上直送成功後直接映射寫入用：整列覆蓋，不動 syncStatus 判斷邏輯（呼叫端已決定好） */
export const upsertFromServer = tableHelpers.upsertFromServer

export const removeRecord = tableHelpers.removeRecord

/** Pull sync 逐筆套用用：本機有未上傳的草稿時跳過覆寫／刪除，見 createMirrorTableHelpers.ts。 */
export const applyServerItem = tableHelpers.applyServerItem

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
    localRevision: 1,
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
    localRevision: nextRevision(existing),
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
    pendingClosedAction: existing.pendingClosedAction === 'reactivate' ? null : 'close',
    syncStatus: nextSyncStatus(existing),
    localRevision: nextRevision(existing),
  })
}

/** 比照後端 reactivate_account：已有同名的使用中帳戶時拒絕，避免推送時才撞 409。 */
export async function reactivateAccount(clientUuid: string): Promise<void> {
  const existing = await getByClientUuid(clientUuid)
  if (!existing) return
  if (await nameExists(existing.name, clientUuid)) {
    throw new Error(`已有名稱為「${existing.name}」的帳戶`)
  }
  await offlineDb.financeAccountMirror.update(clientUuid, {
    isClosed: false,
    pendingClosedAction: existing.pendingClosedAction === 'close' ? null : 'reactivate',
    syncStatus: nextSyncStatus(existing),
    localRevision: nextRevision(existing),
  })
}

/** Close 線上直送成功後直接更新本地鏡像用：只改 isClosed，不動 syncStatus——這筆剛打過 API 成功，
 *  本來就是 synced，不該被標成 pending_update 而被推送佇列重新送出一次（close 端點不是一般欄位更新）。 */
export async function setClosedFromServer(clientUuid: string, isClosed: boolean): Promise<void> {
  await offlineDb.financeAccountMirror.update(clientUuid, { isClosed })
}
