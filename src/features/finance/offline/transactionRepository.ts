/**
 * `finance_transaction_mirror` 表的 CRUD——Local-Only 模式的交易資料，含帳戶餘額增減。
 * 帳戶／類型建立後不可修改，比照後端 update_transaction 的限制（見 finance_transaction_service.py）。
 */
import { offlineDb } from '@/offline/storage/db'
import { findByLocalId } from '@/offline/storage/localId'
import { createMirrorTableHelpers } from '@/offline/mirror/createMirrorTableHelpers'

import { getByClientUuid as getAccount, setBalance } from './accountRepository'
import { applyCashflowDelta, applyStoredDelta } from './financeBalance'
import type {
  FinanceAccountMirrorRecord,
  FinanceTransactionMirrorRecord,
  FinanceTransactionSyncStatus,
  OfflineTransactionInput,
} from './types'

const tableHelpers = createMirrorTableHelpers<
  FinanceTransactionMirrorRecord,
  FinanceTransactionSyncStatus
>(offlineDb.financeTransactionMirror, 'synced')

export async function listTransactions(): Promise<FinanceTransactionMirrorRecord[]> {
  return offlineDb.financeTransactionMirror.toArray()
}

/** 畫面用的本機合成 id（見 localIdFromClientUuid）反查紀錄，走 clientUuid 主鍵索引 */
export async function getByLocalId(
  localId: number,
): Promise<FinanceTransactionMirrorRecord | undefined> {
  return findByLocalId(offlineDb.financeTransactionMirror, localId)
}

export async function getByClientUuid(
  clientUuid: string,
): Promise<FinanceTransactionMirrorRecord | undefined> {
  return offlineDb.financeTransactionMirror.get(clientUuid)
}

/** Local-Only 交易涉及已封存帳戶：對應後端 409 `FINANCE_ACCOUNT_ARCHIVED`，讓 composable 能引導重新啟用。 */
export class ArchivedLocalAccountError extends Error {
  constructor(label: string) {
    super(`${label}帳戶已封存，請先重新啟用`)
    this.name = 'ArchivedLocalAccountError'
  }
}

async function requireAccount(
  clientUuid: string,
  label: string,
): Promise<FinanceAccountMirrorRecord> {
  const account = await getAccount(clientUuid)
  if (!account) throw new Error(`找不到${label}帳戶`)
  if (account.isClosed) throw new ArchivedLocalAccountError(label)
  return account
}

/** 依交易類型套用（或用負的 multiplier 回滾）帳戶餘額異動，逐條對照後端 _apply_balance */
async function applyBalance(input: OfflineTransactionInput, multiplier: 1 | -1): Promise<void> {
  const amount = input.amount * multiplier
  const account = await requireAccount(input.accountClientUuid, '')

  switch (input.transactionType) {
    case 'income': {
      const next = applyCashflowDelta(account.currentBalance, account.accountNature, amount)
      await setBalance(account.clientUuid, next)
      return
    }
    case 'expense': {
      const next = applyCashflowDelta(account.currentBalance, account.accountNature, -amount)
      await setBalance(account.clientUuid, next)
      return
    }
    case 'transfer': {
      if (!input.transferAccountClientUuid) throw new Error('transfer 類型必須指定轉入帳戶')
      const toAccount = await requireAccount(input.transferAccountClientUuid, '轉入')
      const fromNext = applyCashflowDelta(account.currentBalance, account.accountNature, -amount)
      const toNext = applyCashflowDelta(toAccount.currentBalance, toAccount.accountNature, amount)
      await setBalance(account.clientUuid, fromNext)
      await setBalance(toAccount.clientUuid, toNext)
      return
    }
    case 'adjustment_add': {
      const next = applyStoredDelta(account.currentBalance, account.accountNature, amount)
      await setBalance(account.clientUuid, next)
      return
    }
    case 'adjustment_sub': {
      const next = applyStoredDelta(account.currentBalance, account.accountNature, -amount)
      await setBalance(account.clientUuid, next)
      return
    }
  }
}

/** 已經有 serverId（同步過）的欄位更新才標記 pending_update；還沒同步過就維持 pending_create，
 *  比照 body-metric/offline/mirrorRepository.ts 的 updateDraft 判斷邏輯。 */
function nextSyncStatus(
  existing: FinanceTransactionMirrorRecord,
): FinanceTransactionMirrorRecord['syncStatus'] {
  return existing.serverId == null ? 'pending_create' : 'pending_update'
}

/** 比照後端 _assert_category_matches_transaction：收入交易只能用收入分類、支出交易只能用支出分類；
 *  其他類型後端不比對分類類型。本機不擋的話會存出分類類型不符的交易，推送時才被後端拒絕。 */
async function assertCategoryMatchesTransaction(
  transactionType: OfflineTransactionInput['transactionType'],
  categoryClientUuid: string | null,
): Promise<void> {
  if (categoryClientUuid == null) return
  if (transactionType !== 'income' && transactionType !== 'expense') return
  const category = await offlineDb.financeCategoryMirror.get(categoryClientUuid)
  if (category && category.categoryType !== transactionType) {
    throw new Error('分類類型與交易類型不符，請重新選擇分類')
  }
}

/** 餘額異動與交易列必須一起成功或一起撤回：updateTransaction 是「先回滾舊金額、再套新金額」兩步，
 *  第二步被負債不可低於零擋下時，第一步若已寫入就會把餘額改錯，比照後端同一個 DB transaction commit。 */
function inBalanceTransaction<T>(work: () => Promise<T>): Promise<T> {
  return offlineDb.transaction(
    'rw',
    offlineDb.financeAccountMirror,
    offlineDb.financeTransactionMirror,
    work,
  )
}

export async function createTransaction(
  input: OfflineTransactionInput,
): Promise<FinanceTransactionMirrorRecord> {
  if (input.transactionType !== 'transfer' && input.transferAccountClientUuid) {
    throw new Error('非 transfer 類型不可指定轉入帳戶')
  }
  if (
    input.transactionType === 'transfer' &&
    input.accountClientUuid === input.transferAccountClientUuid
  ) {
    throw new Error('轉帳來源與目標帳戶不可相同')
  }
  await assertCategoryMatchesTransaction(input.transactionType, input.categoryClientUuid)

  return inBalanceTransaction(async () => {
    await applyBalance(input, 1)

    const record: FinanceTransactionMirrorRecord = {
      clientUuid: crypto.randomUUID(),
      serverId: null,
      syncStatus: 'pending_create',
      ...input,
    }
    await offlineDb.financeTransactionMirror.put(record)
    return record
  })
}

export async function updateTransaction(
  clientUuid: string,
  patch: Pick<
    OfflineTransactionInput,
    'amount' | 'transactionAt' | 'merchant' | 'description' | 'note' | 'categoryClientUuid'
  >,
): Promise<FinanceTransactionMirrorRecord | null> {
  const current = await getByClientUuid(clientUuid)
  if (current) {
    await assertCategoryMatchesTransaction(current.transactionType, patch.categoryClientUuid)
  }

  return inBalanceTransaction(async () => {
    const existing = await getByClientUuid(clientUuid)
    if (!existing) return null

    // 帳戶／類型不可變，只有金額真的變動時才需要回滾重套餘額（比照後端 update_transaction 的做法）
    if (patch.amount !== existing.amount) {
      await applyBalance(existing, -1)
      await applyBalance({ ...existing, amount: patch.amount }, 1)
    }

    const updated: FinanceTransactionMirrorRecord = {
      ...existing,
      ...patch,
      syncStatus: nextSyncStatus(existing),
    }
    await offlineDb.financeTransactionMirror.put(updated)
    return updated
  })
}

/** 從沒推送過（serverId 為 null）直接整列刪除；已經同步過的原地標記 pending_delete，
 *  等下次 push 時才真的呼叫 API 刪除——比照其他模組的 deleteDraft 判斷邏輯。 */
export async function deleteTransaction(clientUuid: string): Promise<void> {
  await inBalanceTransaction(async () => {
    const existing = await getByClientUuid(clientUuid)
    if (!existing) return
    await applyBalance(existing, -1)
    if (existing.serverId == null) {
      await offlineDb.financeTransactionMirror.delete(clientUuid)
      return
    }
    await offlineDb.financeTransactionMirror.update(clientUuid, { syncStatus: 'pending_delete' })
  })
}

export const listPending = tableHelpers.listPending

export const setStatus = tableHelpers.setStatus

/** Push 成功後：原地把這筆標成 synced，帶入伺服器 id，不刪除——鏡像要永久留著 */
export async function markSynced(clientUuid: string, serverId: number): Promise<void> {
  await offlineDb.financeTransactionMirror.update(clientUuid, { serverId, syncStatus: 'synced' })
}

const PUSHED_FIELDS = [
  'amount',
  'transactionAt',
  'merchant',
  'description',
  'note',
  'categoryClientUuid',
] as const

/** Push 成功後標記同步，但以送出當下的草稿快照做 compare-and-set：等待 API 期間使用者若又編輯或刪除，
 *  這次成功回應只帶入 serverId，保留較新的本機內容與 pending 狀態（下一輪再送），不蓋掉新編輯（M-023）。 */
export async function markSyncedIfUnchanged(
  pushed: FinanceTransactionMirrorRecord,
  serverId: number,
): Promise<void> {
  await offlineDb.transaction('rw', offlineDb.financeTransactionMirror, async () => {
    const current = await offlineDb.financeTransactionMirror.get(pushed.clientUuid)
    if (!current) return
    if (current.syncStatus === 'pending_delete') {
      await offlineDb.financeTransactionMirror.update(pushed.clientUuid, { serverId })
      return
    }
    const changed = PUSHED_FIELDS.some((field) => current[field] !== pushed[field])
    await offlineDb.financeTransactionMirror.update(pushed.clientUuid, {
      serverId,
      syncStatus: changed ? 'pending_update' : 'synced',
    })
  })
}

/** Pull sync／線上直送成功後直接映射寫入用：整列覆蓋 */
export const upsertFromServer = tableHelpers.upsertFromServer

export const removeRecord = tableHelpers.removeRecord

/** Pull sync 逐筆套用用：本機有未上傳的草稿時跳過覆寫／刪除，見 createMirrorTableHelpers.ts。 */
export const applyServerItem = tableHelpers.applyServerItem
