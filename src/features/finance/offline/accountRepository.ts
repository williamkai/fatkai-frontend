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

export async function nameExists(name: string, excludeClientUuid?: string): Promise<boolean> {
  const all = await listAccounts()
  return all.some((a) => a.name === name && a.clientUuid !== excludeClientUuid)
}

export async function createAccount(
  input: OfflineAccountInput,
): Promise<FinanceAccountMirrorRecord> {
  const record: FinanceAccountMirrorRecord = {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    currentBalance: input.initialBalance,
    isClosed: false,
    syncStatus: 'local',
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
  }
  await offlineDb.financeAccountMirror.put(updated)
  return updated
}

export async function setBalance(clientUuid: string, currentBalance: number): Promise<void> {
  await offlineDb.financeAccountMirror.update(clientUuid, { currentBalance })
}

export async function closeAccount(clientUuid: string): Promise<void> {
  await offlineDb.financeAccountMirror.update(clientUuid, { isClosed: true })
}

export async function reactivateAccount(clientUuid: string): Promise<void> {
  await offlineDb.financeAccountMirror.update(clientUuid, { isClosed: false })
}
