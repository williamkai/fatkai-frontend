import { localIdFromClientUuid } from '@/offline/storage/localId'
import type { TransactionItem } from '../types'
import { getByClientUuid as getLocalAccount } from './accountRepository'
import { getByClientUuid as getLocalCategory } from './categoryRepository'
import type { FinanceTransactionMirrorRecord } from './types'

export async function mirrorTransactionToItem(
  record: FinanceTransactionMirrorRecord,
): Promise<TransactionItem | null> {
  const account = await getLocalAccount(record.accountClientUuid)
  if (!account) return null
  const category = record.categoryClientUuid
    ? await getLocalCategory(record.categoryClientUuid)
    : undefined
  const transferAccount = record.transferAccountClientUuid
    ? await getLocalAccount(record.transferAccountClientUuid)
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
  }
}
