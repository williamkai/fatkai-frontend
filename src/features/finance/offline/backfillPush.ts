/**
 * 一次性回填推送：使用者從 Local-Only 切到「同步」時，把本機既有資料整批推上伺服器一次。
 * 依 FK 相依順序推送（分類／帳戶 → 交易，交易需要分類與帳戶的 serverId 才能建立）；分類本身
 * 又分兩輪——父分類一律先於子分類處理，子分類才查得到父分類真正的伺服器 id、正確送出 parent_id
 * （分類階層最多兩層，見 finance_category_service.py 的建立驗證）。
 * 推送靠後端這次補上的 client_uuid 冪等建立（Phase 3）——中途失敗、使用者重新觸發回填時，
 * 已經推送成功的項目會直接被冪等回傳既有資源，不會重複建立。
 *
 * 分類撞名合併：分類沒有食物/動作庫那種「撞名即自動 Fork」的後端機制，本機分類若剛好跟使用者
 * 自己在其他裝置/連線時已經建過的同名同類型同父分類撞名，回填時會直接重用既有伺服器 id
 * （`loadExistingCategoryIdByKey`），不會無腦新建出重複的一份。
 *
 * 回填完成後，本機列保留（syncStatus 標成 'synced'）但畫面之後一律讀線上 API——見
 * useFinanceAccessMode.ts 的模式說明。PWA standalone 裝置在 synced 狀態下，`registerSync.ts`
 * 已把 5 個子項目掛進 syncOrchestrator 的 pull-sync，本機快照會持續跟著伺服器異動更新。
 */
import { offlineDb } from '@/offline/storage/db'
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
import { findParentRecord, listCategories } from './categoryRepository'
import { listGoals } from './goalRepository'
import { listTransactions } from './transactionRepository'
import type { FinanceCategoryMirrorRecord } from './types'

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

function existingCategoryKey(categoryType: string, name: string, parentId: number | null): string {
  return `${categoryType}::${name}::${parentId ?? 'root'}`
}

/**
 * 查詢使用者伺服器上「現有的全部分類」（系統分類 + 自己過去已經建立的自訂分類），依名稱／類型／
 * 父分類對照到既有 id。分類不像食物/動作庫那樣「撞名即自動 Fork」（食物/動作見
 * food_item_service.py／exercise_service.py 的 _apply_own_* 分支）——finance_category_service.py::
 * create_category 撞到同名同類型同父分類直接回 409，沒有伺服器端的自動合併。本機離線建立的分類
 * 若剛好跟使用者自己在其他裝置／連線時已經建過的分類撞名，回填時就要在這裡直接重用既有 id，
 * 不能無腦新建：否則會建出重複的一份，子分類還會因為下面 create 沒送 parent_id 而斷鏈變成頂層
 * 分類（見本檔案下方 backfillPushToServer 的父分類優先處理順序）。查詢失敗一律當成「沒有既有
 * 分類可比對」，退回原本各自新建的邏輯。
 */
async function loadExistingCategoryIdByKey(): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  try {
    const res = await financeCategoryAPI.listAll()
    if (res.result && res.data) {
      for (const item of res.data.items) {
        map.set(existingCategoryKey(item.category_type, item.name, item.parent_id), item.id)
      }
    }
  } catch {
    // 忽略，回傳空 map，退回原本各自新建的邏輯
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
  const existingCategoryIdByKey = await loadExistingCategoryIdByKey()

  const categoryServerIdByClientUuid = new Map<string, number>()
  const categories = await listCategories()
  const isRootCategory = (category: FinanceCategoryMirrorRecord): boolean =>
    findParentRecord(category, categories) === undefined
  // 分類階層最多兩層（見 finance_category_service.py 的建立驗證），父分類一律排在子分類前面處理，
  // 子分類回填時才查得到父分類真正的伺服器 id，才能正確送出 parent_id（否則子分類會斷鏈變成
  // 頂層分類，這是先前這裡的 bug：create 從來沒有送過 parent_id 欄位）。
  const orderedCategories = [
    ...categories.filter(isRootCategory),
    ...categories.filter((c) => !isRootCategory(c)),
  ]
  for (const category of orderedCategories) {
    if (category.serverId != null) {
      categoryServerIdByClientUuid.set(category.clientUuid, category.serverId)
      continue
    }
    // 保險網：categoryRepository.ts 的 ensureSeeded 正常會直接種子真正的系統分類（serverId 一開始就有值），
    // 這裡只在「使用者第一次用 Finance 剛好離線、退回內建清單」這個情境才會真的用到——名稱＋類型
    // 對得上系統分類的話，直接改指向系統分類的真正 id，不重複建立一筆個人分類。
    // 只有 root 才可能合併到系統分類（系統分類都是 root）；自訂子分類即使與系統 root 同類型同名，
    // 也不能併進去，否則子分類語意消失、其交易會以 root 分類建立（M-019）。子分類走下面按父層比對既有分類的邏輯。
    const matchedSystemId = isRootCategory(category)
      ? systemCategoryIdByKey.get(categoryKey(category.categoryType, category.name))
      : undefined
    if (matchedSystemId != null) {
      await offlineDb.financeCategoryMirror.update(category.clientUuid, {
        serverId: matchedSystemId,
        isSystem: true,
        syncStatus: 'synced',
      })
      categoryServerIdByClientUuid.set(category.clientUuid, matchedSystemId)
      continue
    }

    const parentRecord = findParentRecord(category, categories)
    const parentServerId = parentRecord
      ? categoryServerIdByClientUuid.get(parentRecord.clientUuid)
      : undefined
    if (parentRecord && parentServerId == null) {
      // 父分類這輪沒能拿到伺服器 id（例如父分類本身推送失敗）：子分類沒有正確的 parent 可以掛，
      // 一併算失敗，不要建出斷鏈的頂層分類。
      result.failed += 1
      continue
    }

    const matchedExistingId = existingCategoryIdByKey.get(
      existingCategoryKey(category.categoryType, category.name, parentServerId ?? null),
    )
    if (matchedExistingId != null) {
      await offlineDb.financeCategoryMirror.update(category.clientUuid, {
        serverId: matchedExistingId,
        syncStatus: 'synced',
      })
      categoryServerIdByClientUuid.set(category.clientUuid, matchedExistingId)
      continue
    }

    try {
      const res = await financeCategoryAPI.create({
        name: category.name,
        category_type: category.categoryType as CategoryType,
        icon: category.icon ?? undefined,
        color: category.color ?? undefined,
        sort_order: category.sortOrder,
        parent_id: parentServerId,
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
      // 本機已封存的帳戶：建立 API 沒有封存欄位，保留 pending_update＋待封存，交給緊接著的
      // pushAllPendingFinance() 在交易推完後呼叫 /close，否則伺服器上會多出一個開啟中的帳戶
      await offlineDb.financeAccountMirror.update(account.clientUuid, {
        serverId: res.data.id,
        syncStatus: account.pendingClosedAction === 'close' ? 'pending_update' : 'synced',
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
        client_uuid: goal.clientUuid,
      })
      if (!res.result || !res.data) throw new Error(res.message || '目標回填失敗')
      // GoalCreate 沒有 status 欄位，新建一律從 active 起算；archived 是使用者手動狀態，
      // 建立後要立刻補一次 PATCH，否則回填會把本機已封存的目標悄悄復活。
      if (goal.status === 'archived') {
        const archiveRes = await financeGoalAPI.update(res.data.id, { status: 'archived' })
        if (!archiveRes.result) throw new Error(archiveRes.message || '目標封存回填失敗')
      }
      await offlineDb.financeGoalMirror.update(goal.clientUuid, {
        serverId: res.data.id,
        syncStatus: 'synced',
      })
      result.pushedGoals += 1
    } catch (error) {
      console.warn('[backfillPush] 目標回填失敗，保留待重試', goal.clientUuid, error)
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
    // 交易有引用分類／轉入帳戶但對應的 server id 尚未取得：不可省略欄位直接送出（會變成無分類交易
    // 或缺轉入帳戶），算失敗並保留 pending_create，下次回填再重試（M-011）
    if (tx.categoryClientUuid && categoryServerId == null) {
      result.failed += 1
      continue
    }
    const transferAccountServerId = tx.transferAccountClientUuid
      ? accountServerIdByClientUuid.get(tx.transferAccountClientUuid)
      : undefined
    if (tx.transferAccountClientUuid && transferAccountServerId == null) {
      result.failed += 1
      continue
    }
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
    } catch (error) {
      console.warn('[backfillPush] 交易回填失敗，保留待重試', tx.clientUuid, error)
      result.failed += 1
    }
  }

  return result
}
