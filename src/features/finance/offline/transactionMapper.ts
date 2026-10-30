import { localIdFromClientUuid } from '@/offline/storage/localId'
import type { TransactionItem } from '../types'
import { getByClientUuid as getLocalAccount } from './accountRepository'
import { getByClientUuid as getLocalCategory } from './categoryRepository'
import type {
  FinanceAccountMirrorRecord,
  FinanceCategoryMirrorRecord,
  FinanceTransactionMirrorRecord,
} from './types'

export interface FinanceTransactionLookup {
  accounts: ReadonlyMap<string, FinanceAccountMirrorRecord>
  categories: ReadonlyMap<string, FinanceCategoryMirrorRecord>
}

export async function mirrorTransactionToItem(
  record: FinanceTransactionMirrorRecord,
  lookup?: FinanceTransactionLookup,
): Promise<TransactionItem | null> {
  const account = lookup
    ? lookup.accounts.get(record.accountClientUuid)
    : await getLocalAccount(record.accountClientUuid)
  if (!account) return null
  const category = record.categoryClientUuid
    ? lookup
      ? lookup.categories.get(record.categoryClientUuid)
      : await getLocalCategory(record.categoryClientUuid)
    : undefined
  const transferAccount = record.transferAccountClientUuid
    ? lookup
      ? lookup.accounts.get(record.transferAccountClientUuid)
      : await getLocalAccount(record.transferAccountClientUuid)
    : undefined

  return {
    id: localIdFromClientUuid(record.clientUuid),
    client_uuid: record.clientUuid,
    account_id: localIdFromClientUuid(account.clientUuid),
    account: {
      id: localIdFromClientUuid(account.clientUuid),
      name: account.name,
      account_type: account.accountType,
      currency: account.currency,
    },
    category_id: category ? localIdFromClientUuid(category.clientUuid) : null,
    category: category
      ? {
          id: localIdFromClientUuid(category.clientUuid),
          name: category.name,
          icon: category.icon,
          color: category.color,
        }
      : null,
    transaction_type: record.transactionType,
    amount: record.amount,
    transaction_at: record.transactionAt,
    merchant: record.merchant,
    description: record.description,
    note: record.note,
    transfer_account_id: transferAccount ? localIdFromClientUuid(transferAccount.clientUuid) : null,
    transfer_account: transferAccount
      ? {
          id: localIdFromClientUuid(transferAccount.clientUuid),
          name: transferAccount.name,
          account_type: transferAccount.accountType,
          currency: transferAccount.currency,
        }
      : null,
    created_at: '',
    updated_at: '',
    ...localSyncState(record),
  }
}

function localSyncState(
  record: FinanceTransactionMirrorRecord,
): Pick<TransactionItem, 'local_sync_state'> {
  if (record.syncStatus === 'blocked') return { local_sync_state: 'blocked' }
  if (record.syncStatus === 'pending_create' || record.syncStatus === 'pending_update') {
    return { local_sync_state: 'pending' }
  }
  return {}
}

/** 列表已讀入關聯表時共用同一份快照，不再逐筆查詢 IndexedDB。 */
export async function mirrorTransactionsToItems(
  records: FinanceTransactionMirrorRecord[],
  accounts: FinanceAccountMirrorRecord[],
  categories: FinanceCategoryMirrorRecord[],
): Promise<TransactionItem[]> {
  const lookup: FinanceTransactionLookup = {
    accounts: new Map(accounts.map((account) => [account.clientUuid, account])),
    categories: new Map(categories.map((category) => [category.clientUuid, category])),
  }
  const mapped = await Promise.all(records.map((record) => mirrorTransactionToItem(record, lookup)))
  return mapped.filter((item): item is TransactionItem => item !== null)
}
