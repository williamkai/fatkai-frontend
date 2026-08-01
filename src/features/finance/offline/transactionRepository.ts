/**
 * `finance_transaction_mirror` 表的 CRUD——Local-Only 模式的交易資料，含帳戶餘額增減。
 * 帳戶／類型建立後不可修改，比照後端 update_transaction 的限制（見 finance_transaction_service.py）。
 */
import { offlineDb } from '@/core/offline/db'

import { getByClientUuid as getAccount, setBalance } from './accountRepository'
import { applyCashflowDelta, applyStoredDelta } from './financeBalance'
import type {
  FinanceAccountMirrorRecord,
  FinanceTransactionMirrorRecord,
  OfflineTransactionInput,
} from './types'

export async function listTransactions(): Promise<FinanceTransactionMirrorRecord[]> {
  return offlineDb.financeTransactionMirror.toArray()
}

export async function getByClientUuid(
  clientUuid: string,
): Promise<FinanceTransactionMirrorRecord | undefined> {
  return offlineDb.financeTransactionMirror.get(clientUuid)
}

async function requireAccount(
  clientUuid: string,
  label: string,
): Promise<FinanceAccountMirrorRecord> {
  const account = await getAccount(clientUuid)
  if (!account) throw new Error(`找不到${label}帳戶`)
  if (account.isClosed) throw new Error(`${label}帳戶已封存，請先重新啟用`)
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

  await applyBalance(input, 1)

  const record: FinanceTransactionMirrorRecord = {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    syncStatus: 'local',
    ...input,
  }
  await offlineDb.financeTransactionMirror.put(record)
  return record
}

export async function updateTransaction(
  clientUuid: string,
  patch: Pick<
    OfflineTransactionInput,
    'amount' | 'transactionAt' | 'merchant' | 'description' | 'note' | 'categoryClientUuid'
  >,
): Promise<FinanceTransactionMirrorRecord | null> {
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
  }
  await offlineDb.financeTransactionMirror.put(updated)
  return updated
}

export async function deleteTransaction(clientUuid: string): Promise<void> {
  const existing = await getByClientUuid(clientUuid)
  if (!existing) return
  await applyBalance(existing, -1)
  await offlineDb.financeTransactionMirror.delete(clientUuid)
}
