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
import {
  financeAccountAPI,
  financeBudgetAPI,
  financeCategoryAPI,
  financeGoalAPI,
  financeTransactionAPI,
} from '../api'
import type { AccountType, CategoryType, TransactionType } from '../types'
import { listAccounts } from './accountRepository'
import { listBudgets } from './budgetRepository'
import { listCategories } from './categoryRepository'
import { listGoals } from './goalRepository'
import { listTransactions } from './transactionRepository'

export interface BackfillResult {
  pushedCategories: number
  pushedAccounts: number
  pushedBudgets: number
  pushedGoals: number
  pushedTransactions: number
  failed: number
}

function categoryKey(categoryType: string, name: string): string {
  return `${categoryType}::${name}`
}

/** 查詢失敗（例如回填當下網路不穩）一律當成「沒有系統分類可比對」，不能讓整個回填流程中斷 */
async function loadSystemCategoryIdByKey(): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  try {
    const res = await financeCategoryAPI.listDefaults()
    if (res.result && res.data) {
      for (const item of res.data) {
        map.set(categoryKey(item.category_type, item.name), item.id)
      }
    }
  } catch {
    // 忽略，回傳空 map，退回原本「當成全新個人分類」的邏輯
  }
  return map
}

export async function backfillPushToServer(): Promise<BackfillResult> {
  const result: BackfillResult = {
    pushedCategories: 0,
    pushedAccounts: 0,
    pushedBudgets: 0,
    pushedGoals: 0,
    pushedTransactions: 0,
    failed: 0,
  }

  const systemCategoryIdByKey = await loadSystemCategoryIdByKey()

  const categoryServerIdByClientUuid = new Map<string, number>()
  const categories = await listCategories()
  for (const category of categories) {
    if (category.serverId != null) {
      categoryServerIdByClientUuid.set(category.clientUuid, category.serverId)
      continue
    }
    // 保險網：categoryRepository.ts 的 ensureSeeded 正常會直接種子真正的系統分類（serverId 一開始就有值），
    // 這裡只在「使用者第一次用 Finance 剛好離線、退回內建清單」這個情境才會真的用到——名稱＋類型
    // 對得上系統分類的話，直接改指向系統分類的真正 id，不重複建立一筆個人分類。
    const matchedSystemId = systemCategoryIdByKey.get(
      categoryKey(category.categoryType, category.name),
    )
    if (matchedSystemId != null) {
      await offlineDb.financeCategoryMirror.update(category.clientUuid, {
        serverId: matchedSystemId,
        isSystem: true,
        syncStatus: 'synced',
      })
      categoryServerIdByClientUuid.set(category.clientUuid, matchedSystemId)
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

  const budgets = await listBudgets()
  for (const budget of budgets) {
    if (budget.serverId != null) continue
    let itemsFailed = false
    const items = budget.items.map((item) => {
      const categoryServerId = categoryServerIdByClientUuid.get(item.categoryClientUuid)
      if (categoryServerId == null) itemsFailed = true
      return { category_id: categoryServerId ?? 0, limit_amount: String(item.limitAmount) }
    })
    if (itemsFailed) {
      result.failed += 1
      continue
    }
    try {
      const res = await financeBudgetAPI.create({
        name: budget.name,
        period_type: budget.periodType,
        billing_start_day: budget.billingStartDay,
        total_limit_amount:
          budget.totalLimitAmount != null ? String(budget.totalLimitAmount) : undefined,
        is_active: budget.isActive,
        items,
        client_uuid: budget.clientUuid,
      })
      if (!res.result || !res.data) throw new Error(res.message || '預算回填失敗')
      await offlineDb.financeBudgetMirror.update(budget.clientUuid, {
        serverId: res.data.id,
        syncStatus: 'synced',
      })
      result.pushedBudgets += 1
    } catch {
      result.failed += 1
    }
  }

  const goals = await listGoals()
  for (const goal of goals) {
    if (goal.serverId != null) continue
    const linkedAccountServerId = accountServerIdByClientUuid.get(goal.linkedAccountClientUuid)
    if (linkedAccountServerId == null) {
      result.failed += 1
      continue
    }
    try {
      const res = await financeGoalAPI.create({
        name: goal.name,
        target_amount: String(goal.targetAmount),
        linked_account_id: linkedAccountServerId,
        target_date: goal.targetDate ?? undefined,
        note: goal.note ?? undefined,
      })
      if (!res.result || !res.data) throw new Error(res.message || '目標回填失敗')
      // GoalCreate 沒有 status 欄位，新建一律從 active 起算；archived 是使用者手動狀態，
      // 建立後要立刻補一次 PATCH，否則回填會把本機已封存的目標悄悄復活。
      if (goal.status === 'archived') {
        await financeGoalAPI.update(res.data.id, { status: 'archived' })
      }
      await offlineDb.financeGoalMirror.update(goal.clientUuid, {
        serverId: res.data.id,
        syncStatus: 'synced',
      })
      result.pushedGoals += 1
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
