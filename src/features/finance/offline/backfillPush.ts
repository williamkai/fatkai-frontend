/**
 * 一次性回填推送：使用者從 Local-Only 切到「同步」時，把本機既有資料整批推上伺服器一次。
 * 依 FK 相依順序推送（分類／帳戶 → 交易，交易需要分類與帳戶的 serverId 才能建立）。
 * 推送靠後端這次補上的 client_uuid 冪等建立（Phase 3）——中途失敗、使用者重新觸發回填時，
 * 已經推送成功的項目會直接被冪等回傳既有資源，不會重複建立。
 *
 * 回填完成後，本機列保留（syncStatus 標成 'synced'）但畫面之後一律讀線上 API——見
 * useFinanceAccessMode.ts 的模式說明。之後若再切回 Local-Only，這份本機快照仍在，只是可能落後於
 * 伺服器上後續的異動（v1 沒有 Finance 的 pull-sync，這是已知限制）。
 */
import { offlineDb } from '@/core/offline/db'
import { financeAccountAPI, financeCategoryAPI, financeTransactionAPI } from '../api'
import type { AccountType, CategoryType, TransactionType } from '../types'
import { listAccounts } from './accountRepository'
import { listCategories } from './categoryRepository'
import { listTransactions } from './transactionRepository'

export interface BackfillResult {
  pushedCategories: number
  pushedAccounts: number
  pushedTransactions: number
  failed: number
}

export async function backfillPushToServer(): Promise<BackfillResult> {
  const result: BackfillResult = {
    pushedCategories: 0,
    pushedAccounts: 0,
    pushedTransactions: 0,
    failed: 0,
  }

  const categoryServerIdByClientUuid = new Map<string, number>()
  const categories = await listCategories()
  for (const category of categories) {
    if (category.serverId != null) {
      categoryServerIdByClientUuid.set(category.clientUuid, category.serverId)
      continue
    }
    try {
      const res = await financeCategoryAPI.create({
        name: category.name,
        category_type: category.categoryType as CategoryType,
        icon: category.icon ?? undefined,
        color: category.color ?? undefined,
        client_uuid: category.clientUuid,
      })
      if (!res.result || !res.data) throw new Error(res.message || '分類回填失敗')
      await offlineDb.financeCategoryMirror.update(category.clientUuid, {
        serverId: res.data.id,
        syncStatus: 'synced',
      })
      categoryServerIdByClientUuid.set(category.clientUuid, res.data.id)
      result.pushedCategories += 1
    } catch {
      result.failed += 1
    }
  }

  const accountServerIdByClientUuid = new Map<string, number>()
  const accounts = await listAccounts()
  for (const account of accounts) {
    if (account.serverId != null) {
      accountServerIdByClientUuid.set(account.clientUuid, account.serverId)
      continue
    }
    try {
      const res = await financeAccountAPI.create({
        name: account.name,
        account_type: account.accountType as AccountType,
        account_nature: account.accountNature,
        currency: account.currency,
        initial_balance: String(account.initialBalance),
        note: account.note ?? undefined,
        credit_card_settings: account.creditCardSettings
          ? {
              credit_limit:
                account.creditCardSettings.creditLimit != null
                  ? String(account.creditCardSettings.creditLimit)
                  : null,
              billing_day: account.creditCardSettings.billingDay,
              payment_due_day: account.creditCardSettings.paymentDueDay,
            }
          : undefined,
        client_uuid: account.clientUuid,
      })
      if (!res.result || !res.data) throw new Error(res.message || '帳戶回填失敗')
      await offlineDb.financeAccountMirror.update(account.clientUuid, {
        serverId: res.data.id,
        syncStatus: 'synced',
      })
      accountServerIdByClientUuid.set(account.clientUuid, res.data.id)
      result.pushedAccounts += 1
    } catch {
      result.failed += 1
    }
  }

  const transactions = await listTransactions()
  for (const tx of transactions) {
    if (tx.serverId != null) continue
    const accountServerId = accountServerIdByClientUuid.get(tx.accountClientUuid)
    if (accountServerId == null) {
      result.failed += 1
      continue
    }
    const categoryServerId = tx.categoryClientUuid
      ? categoryServerIdByClientUuid.get(tx.categoryClientUuid)
      : undefined
    const transferAccountServerId = tx.transferAccountClientUuid
      ? accountServerIdByClientUuid.get(tx.transferAccountClientUuid)
      : undefined
    try {
      const res = await financeTransactionAPI.create({
        account_id: accountServerId,
        category_id: categoryServerId ?? undefined,
        transaction_type: tx.transactionType as TransactionType,
        amount: String(tx.amount),
        transaction_at: tx.transactionAt,
        merchant: tx.merchant ?? undefined,
        description: tx.description ?? undefined,
        note: tx.note ?? undefined,
        transfer_account_id: transferAccountServerId ?? undefined,
        client_uuid: tx.clientUuid,
      })
      if (!res.result || !res.data) throw new Error(res.message || '交易回填失敗')
      await offlineDb.financeTransactionMirror.update(tx.clientUuid, {
        serverId: res.data.id,
        syncStatus: 'synced',
      })
      result.pushedTransactions += 1
    } catch {
      result.failed += 1
    }
  }

  return result
}
