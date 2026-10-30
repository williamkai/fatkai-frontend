/**
 * `finance_transaction_mirror` 表的 CRUD——Local-Only 模式的交易資料，含帳戶餘額增減。
 * 帳戶／類型建立後不可修改，比照後端 update_transaction 的限制（見 finance_transaction_service.py）。
 */
import { offlineDb } from '@/offline/storage/db'
import { findByLocalId } from '@/offline/storage/localId'
import {
  createMirrorTableHelpers,
  type RevisionWriteOutcome,
} from '@/offline/mirror/createMirrorTableHelpers'
import { nextRevision } from '@/offline/mirror/mirrorRevision'

import { getByClientUuid as getAccount, setBalance } from './accountRepository'
import { applyStoredDelta } from './financeBalance'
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

/** 線上直送更新的版本憑證與回應寫回（見 offline/mirror/onlineMutation.ts） */
export const mirrorTable = tableHelpers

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

/** 現金流方向：資產帳戶原方向套用；負債帳戶方向相反（同 financeBalance.applyCashflowDelta） */
function cashflowEffect(account: FinanceAccountMirrorRecord, delta: number): number {
  return account.accountNature === 'asset' ? delta : -delta
}

/**
 * 依交易類型套用（或用負的 multiplier 回滾）帳戶餘額異動，逐條對照後端 _apply_balance。
 * 先把所有 changes 依帳戶合併成淨差額，最後每個帳戶只檢查並寫入一次最終餘額——
 * 更新金額時「回滾舊的＋套用新的」不能各自檢查負債不可低於零（比照後端只檢查合併後的最終欠款）。
 */
async function applyBalances(
  changes: ReadonlyArray<readonly [OfflineTransactionInput, 1 | -1]>,
): Promise<void> {
  const deltas = new Map<string, { account: FinanceAccountMirrorRecord; delta: number }>()
  const add = (account: FinanceAccountMirrorRecord, delta: number): void => {
    const entry = deltas.get(account.clientUuid)
    if (entry) entry.delta += delta
    else deltas.set(account.clientUuid, { account, delta })
  }

  for (const [input, multiplier] of changes) {
    const amount = input.amount * multiplier
    const account = await requireAccount(input.accountClientUuid, '')
    switch (input.transactionType) {
      case 'income':
        add(account, cashflowEffect(account, amount))
        break
      case 'expense':
        add(account, cashflowEffect(account, -amount))
        break
      case 'transfer': {
        if (!input.transferAccountClientUuid) throw new Error('transfer 類型必須指定轉入帳戶')
        const toAccount = await requireAccount(input.transferAccountClientUuid, '轉入')
        add(account, cashflowEffect(account, -amount))
        add(toAccount, cashflowEffect(toAccount, amount))
        break
      }
      case 'adjustment_add':
        add(account, amount)
        break
      case 'adjustment_sub':
        add(account, -amount)
        break
    }
  }

  for (const { account, delta } of deltas.values()) {
    const next = applyStoredDelta(account.currentBalance, account.accountNature, delta)
    await setBalance(account.clientUuid, next)
  }
}

function applyBalance(input: OfflineTransactionInput, multiplier: 1 | -1): Promise<void> {
  return applyBalances([[input, multiplier]])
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
      localRevision: 1,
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
      await applyBalances([
        [existing, -1],
        [{ ...existing, amount: patch.amount }, 1],
      ])
    }

    const updated: FinanceTransactionMirrorRecord = {
      ...existing,
      ...patch,
      syncStatus: nextSyncStatus(existing),
      localRevision: nextRevision(existing),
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
    await offlineDb.financeTransactionMirror.update(clientUuid, {
      syncStatus: 'pending_delete',
      localRevision: nextRevision(existing),
    })
  })
}

export const listPending = tableHelpers.listPending

export const setStatus = tableHelpers.setStatus

/** Push 成功後：原地把這筆標成 synced，帶入伺服器 id，不刪除——鏡像要永久留著 */
export async function markSynced(clientUuid: string, serverId: number): Promise<void> {
  await offlineDb.financeTransactionMirror.update(clientUuid, { serverId, syncStatus: 'synced' })
}

/**
 * Push 成功後標記同步，以送出當下的草稿做 compare-and-set：等待 API 期間使用者若又編輯或刪除，
 * 這次成功回應只帶入 serverId，保留較新的本機內容與 pending 狀態（刪除意圖維持 pending_delete，
 * 下一輪再送），不蓋掉新編輯。以 localRevision 判斷「是否被改過」，不再逐欄位比對。
 */
export function markSyncedIfUnchanged(
  pushed: FinanceTransactionMirrorRecord,
  serverId: number,
): Promise<RevisionWriteOutcome> {
  return tableHelpers.markSyncedIfRevisionUnchanged(
    pushed,
    { serverId },
    {
      idPatch: { serverId },
      supersededStatus: (current) =>
        current.syncStatus === 'pending_delete' ? 'pending_delete' : 'pending_update',
    },
  )
}

/** Pull sync／線上直送成功後直接映射寫入用：整列覆蓋 */
export const upsertFromServer = tableHelpers.upsertFromServer

export const removeRecord = tableHelpers.removeRecord

/** Pull sync 逐筆套用用：本機有未上傳的草稿時跳過覆寫／刪除，見 createMirrorTableHelpers.ts。 */
export const applyServerItem = tableHelpers.applyServerItem
