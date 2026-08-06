/**
 * Pull sync：把伺服器上有異動（含已關閉/刪除）的資料分頁抓回來，寫進本地鏡像。同一套「依游標
 * 分頁抓到抓完為止」邏輯，見 body-metric 的 pullSync.ts。Account／Category／Budget／Goal／
 * Transaction 五個子項目全部接上這條路徑。
 *
 * 帳戶的「關閉」（POST /accounts/{id}/close）跟一般刪除是同一套後端機制（設定 deleted_at），
 * 所以這裡跟其他模組一樣：deleted_at 非 null 就直接把本機鏡像那筆整列移除，不會走
 * FinanceAccountMirrorRecord.isClosed 這個欄位——isClosed 只有本機尚未推送過的離線草稿才會用到
 * （見 accountRepository.ts），已同步的帳戶「關閉」等同從本機鏡像消失，「重新啟用」則等同下次
 * 同步時又重新出現。
 */
import { offlineDb } from '@/core/offline/db'

import {
  financeAccountAPI,
  financeBudgetAPI,
  financeCategoryAPI,
  financeGoalAPI,
  financeTransactionAPI,
} from '../api'
import type { AccountItem, BudgetItem, CategoryItem, GoalItem, TransactionItem } from '../types'
import { getByServerId as getAccountByServerId, upsertFromServer } from './accountRepository'
import {
  ensureSeeded as ensureCategoriesSeeded,
  getByServerId as getCategoryByServerId,
  hasSystemCategories,
  upsertFromServer as upsertCategoryFromServer,
} from './categoryRepository'
import { upsertFromServer as upsertBudgetFromServer } from './budgetRepository'
import { upsertFromServer as upsertGoalFromServer } from './goalRepository'
import { upsertFromServer as upsertTransactionFromServer } from './transactionRepository'
import type {
  FinanceAccountMirrorRecord,
  FinanceBudgetMirrorRecord,
  FinanceCategoryMirrorRecord,
  FinanceGoalMirrorRecord,
  FinanceTransactionMirrorRecord,
} from './types'

export const SYNC_MODULE_KEY = 'financeAccount'
const PER_PAGE = 100

async function readCursor(): Promise<string | null> {
  const meta = await offlineDb.syncMeta.get(SYNC_MODULE_KEY)
  return meta?.lastSyncedAt ?? null
}

async function writeCursor(lastSyncedAt: string): Promise<void> {
  await offlineDb.syncMeta.put({ module: SYNC_MODULE_KEY, lastSyncedAt })
}

/** 只用到 base item 就有的欄位，接受 AccountSyncItem 或 create/update 回應的 AccountItem 皆可，
 *  供 useFinanceAccounts.ts 線上直送成功後直接映射寫入本地鏡像用，不用再多打一次 /sync。 */
export function toMirrorRecord(item: AccountItem): FinanceAccountMirrorRecord {
  return {
    clientUuid: item.client_uuid,
    serverId: item.id,
    name: item.name,
    accountType: item.account_type,
    accountNature: item.account_nature,
    currency: item.currency,
    initialBalance: item.initial_balance,
    currentBalance: item.current_balance,
    note: item.note,
    creditCardSettings: item.credit_card_settings
      ? {
          creditLimit: item.credit_card_settings.credit_limit,
          billingDay: item.credit_card_settings.billing_day,
          paymentDueDay: item.credit_card_settings.payment_due_day,
        }
      : null,
    // 走到這裡代表 deleted_at 是 null（還沒被關閉/刪除），一律視為未關閉，見檔案頂部說明。
    isClosed: false,
    syncStatus: 'synced',
  }
}

interface AccountSyncPageItem extends AccountItem {
  deleted_at: string | null
}

async function applyPage(items: AccountSyncPageItem[]): Promise<string | null> {
  let latest: string | null = null
  for (const item of items) {
    if (item.deleted_at) {
      await offlineDb.financeAccountMirror.delete(item.client_uuid)
    } else {
      await upsertFromServer(toMirrorRecord(item))
    }
    if (latest === null || item.updated_at > latest) {
      latest = item.updated_at
    }
  }
  return latest
}

/** 依游標分頁抓到抓完為止；資料量再大也是同一套邏輯，不特別區分首次或例行同步。 */
export async function syncFromServer(): Promise<void> {
  const since = (await readCursor()) ?? undefined
  let page = 1

  for (;;) {
    const res = await financeAccountAPI.sync({ since, page, per_page: PER_PAGE })
    if (!res.result || !res.data) break

    const items = res.data.items
    const latestInPage = await applyPage(items)
    if (latestInPage) {
      await writeCursor(latestInPage)
    }

    if (items.length < PER_PAGE) break
    page += 1
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Category（只同步「使用者自訂」分類，系統分類走 categoryRepository.ts::ensureSeeded 的全量種子）
// ─────────────────────────────────────────────────────────────────────────

export const SYNC_MODULE_KEY_CATEGORY = 'financeCategory'

async function readCategoryCursor(): Promise<string | null> {
  const meta = await offlineDb.syncMeta.get(SYNC_MODULE_KEY_CATEGORY)
  return meta?.lastSyncedAt ?? null
}

async function writeCategoryCursor(lastSyncedAt: string): Promise<void> {
  await offlineDb.syncMeta.put({ module: SYNC_MODULE_KEY_CATEGORY, lastSyncedAt })
}

/** 只用到 base item 就有的欄位，接受 CategorySyncItem 或 create/update 回應的 CategoryItem 皆可，
 *  供 useFinanceCategories.ts 線上直送成功後直接映射寫入本地鏡像用，不用再多打一次 /sync。 */
export function toCategoryMirrorRecord(item: CategoryItem): FinanceCategoryMirrorRecord {
  return {
    clientUuid: item.client_uuid,
    serverId: item.id,
    name: item.name,
    categoryType: item.category_type,
    icon: item.icon,
    color: item.color,
    sortOrder: item.sort_order,
    // parent_id 原樣存伺服器 id，讀取時才由 categoryRepository.ts::resolveDisplayParentId 查表
    // 解析成本機合成 id，不受父子分類彼此同步順序影響。
    parentServerId: item.parent_id,
    parentClientUuid: null,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
    // 這裡只會收到使用者自訂分類（is_system 恆為 false），見檔案頂部說明。
    isSystem: false,
    syncStatus: 'synced',
  }
}

interface CategorySyncPageItem extends CategoryItem {
  deleted_at: string | null
}

async function applyCategoryPage(items: CategorySyncPageItem[]): Promise<string | null> {
  let latest: string | null = null
  for (const item of items) {
    if (item.deleted_at) {
      await offlineDb.financeCategoryMirror.delete(item.client_uuid)
    } else {
      await upsertCategoryFromServer(toCategoryMirrorRecord(item))
    }
    if (latest === null || item.updated_at > latest) {
      latest = item.updated_at
    }
  }
  return latest
}

/** 種系統分類 + 修復斷鏈參照；不受游標是否落後影響，syncOrchestrator 每次都會嘗試呼叫一次
 *  （見 checkAndSyncAllModules），修復好的裝置游標已追上伺服器、不會再進到 syncFromServer()。 */
export async function ensureCategoryLinksRepaired(): Promise<void> {
  await ensureCategoriesSeeded()
  await repairMissingCategoryLinksOnce()
}

export async function syncCategoryFromServer(): Promise<void> {
  // 系統分類一定要先種好，Budget／Transaction 待會反查 category_id → 本地 clientUuid 才找得到；
  // 順便修復「分類還沒種好前就已經同步過」留下的斷鏈參照，見檔案底部 repairMissingCategoryLinksOnce()。
  await ensureCategoryLinksRepaired()

  const since = (await readCategoryCursor()) ?? undefined
  let page = 1

  for (;;) {
    const res = await financeCategoryAPI.sync({ since, page, per_page: PER_PAGE })
    if (!res.result || !res.data) break

    const items = res.data.items
    const latestInPage = await applyCategoryPage(items)
    if (latestInPage) {
      await writeCategoryCursor(latestInPage)
    }

    if (items.length < PER_PAGE) break
    page += 1
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Budget
// ─────────────────────────────────────────────────────────────────────────

export const SYNC_MODULE_KEY_BUDGET = 'financeBudget'

async function readBudgetCursor(): Promise<string | null> {
  const meta = await offlineDb.syncMeta.get(SYNC_MODULE_KEY_BUDGET)
  return meta?.lastSyncedAt ?? null
}

async function writeBudgetCursor(lastSyncedAt: string): Promise<void> {
  await offlineDb.syncMeta.put({ module: SYNC_MODULE_KEY_BUDGET, lastSyncedAt })
}

/** items 的 category_id 反查本地分類 clientUuid；本機還沒有對應分類（理論上 Category 已經先
 *  同步過，這裡只是防禦）就跳過該筆明細，不讓整個預算映射失敗。 */
async function resolveBudgetItems(
  items: BudgetItem['items'],
): Promise<FinanceBudgetMirrorRecord['items']> {
  const resolved: FinanceBudgetMirrorRecord['items'] = []
  for (const item of items) {
    const category = await getCategoryByServerId(item.category_id)
    if (!category) {
      console.warn('[finance] 預算明細對應的分類尚未同步到本機，先略過這筆明細', item.category_id)
      continue
    }
    resolved.push({ categoryClientUuid: category.clientUuid, limitAmount: item.limit_amount })
  }
  return resolved
}

/** 只用到 base item 就有的欄位，接受 BudgetSyncItem 或 create/update 回應的 BudgetItem 皆可，
 *  供 useFinanceBudgets.ts 線上直送成功後直接映射寫入本地鏡像用，不用再多打一次 /sync。 */
export async function toBudgetMirrorRecord(item: BudgetItem): Promise<FinanceBudgetMirrorRecord> {
  return {
    clientUuid: item.client_uuid,
    serverId: item.id,
    name: item.name,
    periodType: item.period_type,
    billingStartDay: item.billing_start_day,
    totalLimitAmount: item.total_limit_amount,
    isActive: item.is_active,
    items: await resolveBudgetItems(item.items),
    syncStatus: 'synced',
  }
}

interface BudgetSyncPageItem extends BudgetItem {
  deleted_at: string | null
}

async function applyBudgetPage(items: BudgetSyncPageItem[]): Promise<string | null> {
  let latest: string | null = null
  for (const item of items) {
    if (item.deleted_at) {
      await offlineDb.financeBudgetMirror.delete(item.client_uuid)
    } else {
      await upsertBudgetFromServer(await toBudgetMirrorRecord(item))
    }
    if (latest === null || item.updated_at > latest) {
      latest = item.updated_at
    }
  }
  return latest
}

export async function syncBudgetFromServer(): Promise<void> {
  const since = (await readBudgetCursor()) ?? undefined
  let page = 1

  for (;;) {
    const res = await financeBudgetAPI.sync({ since, page, per_page: PER_PAGE })
    if (!res.result || !res.data) break

    const items = res.data.items
    const latestInPage = await applyBudgetPage(items)
    if (latestInPage) {
      await writeBudgetCursor(latestInPage)
    }

    if (items.length < PER_PAGE) break
    page += 1
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Goal
// ─────────────────────────────────────────────────────────────────────────

export const SYNC_MODULE_KEY_GOAL = 'financeGoal'

async function readGoalCursor(): Promise<string | null> {
  const meta = await offlineDb.syncMeta.get(SYNC_MODULE_KEY_GOAL)
  return meta?.lastSyncedAt ?? null
}

async function writeGoalCursor(lastSyncedAt: string): Promise<void> {
  await offlineDb.syncMeta.put({ module: SYNC_MODULE_KEY_GOAL, lastSyncedAt })
}

/** 只用到 base item 就有的欄位，接受 GoalSyncItem 或 create/update 回應的 GoalItem 皆可，供
 *  useFinanceGoals.ts 線上直送成功後直接映射寫入本地鏡像用，不用再多打一次 /sync。linked_account_id
 *  反查不到本地帳戶（理論上 Account 已經先同步過，這裡只是防禦）就回傳 null，呼叫端要略過這筆。 */
export async function toGoalMirrorRecord(item: GoalItem): Promise<FinanceGoalMirrorRecord | null> {
  const account = await getAccountByServerId(item.linked_account_id)
  if (!account) return null
  return {
    clientUuid: item.client_uuid,
    serverId: item.id,
    name: item.name,
    targetAmount: item.target_amount,
    linkedAccountClientUuid: account.clientUuid,
    targetDate: item.target_date,
    note: item.note,
    status: item.status,
    syncStatus: 'synced',
  }
}

interface GoalSyncPageItem extends GoalItem {
  deleted_at: string | null
}

async function applyGoalPage(items: GoalSyncPageItem[]): Promise<string | null> {
  let latest: string | null = null
  for (const item of items) {
    if (item.deleted_at) {
      await offlineDb.financeGoalMirror.delete(item.client_uuid)
    } else {
      const record = await toGoalMirrorRecord(item)
      if (!record) {
        console.warn(
          '[finance] 目標綁定的帳戶尚未同步到本機，先略過這筆目標',
          item.linked_account_id,
        )
        continue
      }
      await upsertGoalFromServer(record)
    }
    if (latest === null || item.updated_at > latest) {
      latest = item.updated_at
    }
  }
  return latest
}

export async function syncGoalFromServer(): Promise<void> {
  const since = (await readGoalCursor()) ?? undefined
  let page = 1

  for (;;) {
    const res = await financeGoalAPI.sync({ since, page, per_page: PER_PAGE })
    if (!res.result || !res.data) break

    const items = res.data.items
    const latestInPage = await applyGoalPage(items)
    if (latestInPage) {
      await writeGoalCursor(latestInPage)
    }

    if (items.length < PER_PAGE) break
    page += 1
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Transaction
// ─────────────────────────────────────────────────────────────────────────

export const SYNC_MODULE_KEY_TRANSACTION = 'financeTransaction'

async function readTransactionCursor(): Promise<string | null> {
  const meta = await offlineDb.syncMeta.get(SYNC_MODULE_KEY_TRANSACTION)
  return meta?.lastSyncedAt ?? null
}

async function writeTransactionCursor(lastSyncedAt: string): Promise<void> {
  await offlineDb.syncMeta.put({ module: SYNC_MODULE_KEY_TRANSACTION, lastSyncedAt })
}

/** 只用到 base item 就有的欄位，接受 TransactionSyncItem 或 create/update 回應的 TransactionItem
 *  皆可，供 useFinanceTransactions.ts 線上直送成功後直接映射寫入本地鏡像用，不用再多打一次 /sync。
 *  account_id 反查不到本地帳戶（理論上 Account 已經先同步過，這裡只是防禦）就回傳 null，呼叫端
 *  要略過這筆；category_id／transfer_account_id 反查不到就當作 null（分類可能已被刪除，
 *  轉入帳戶理論上不會發生，一樣防禦性處理）。 */
export async function toTransactionMirrorRecord(
  item: TransactionItem,
): Promise<FinanceTransactionMirrorRecord | null> {
  const account = await getAccountByServerId(item.account_id)
  if (!account) return null
  const category =
    item.category_id != null ? await getCategoryByServerId(item.category_id) : undefined
  const transferAccount =
    item.transfer_account_id != null
      ? await getAccountByServerId(item.transfer_account_id)
      : undefined
  return {
    clientUuid: item.client_uuid,
    serverId: item.id,
    accountClientUuid: account.clientUuid,
    categoryClientUuid: category?.clientUuid ?? null,
    transactionType: item.transaction_type,
    amount: item.amount,
    transactionAt: item.transaction_at,
    merchant: item.merchant,
    description: item.description,
    note: item.note,
    transferAccountClientUuid: transferAccount?.clientUuid ?? null,
    syncStatus: 'synced',
  }
}

interface TransactionSyncPageItem extends TransactionItem {
  deleted_at: string | null
}

async function applyTransactionPage(items: TransactionSyncPageItem[]): Promise<string | null> {
  let latest: string | null = null
  for (const item of items) {
    if (item.deleted_at) {
      await offlineDb.financeTransactionMirror.delete(item.client_uuid)
    } else {
      const record = await toTransactionMirrorRecord(item)
      if (!record) {
        console.warn('[finance] 交易涉及的帳戶尚未同步到本機，先略過這筆交易', item.account_id)
        continue
      }
      await upsertTransactionFromServer(record)
    }
    if (latest === null || item.updated_at > latest) {
      latest = item.updated_at
    }
  }
  return latest
}

export async function syncTransactionFromServer(): Promise<void> {
  const since = (await readTransactionCursor()) ?? undefined
  let page = 1

  for (;;) {
    const res = await financeTransactionAPI.sync({ since, page, per_page: PER_PAGE })
    if (!res.result || !res.data) break

    const items = res.data.items
    const latestInPage = await applyTransactionPage(items)
    if (latestInPage) {
      await writeTransactionCursor(latestInPage)
    }

    if (items.length < PER_PAGE) break
    page += 1
  }
}

// ─────────────────────────────────────────────────────────────────────────
// 一次性修復：分類還沒種好前就同步過的交易／預算，category_id 反查斷鏈
// ─────────────────────────────────────────────────────────────────────────

/**
 * 舊版流程裡，`ensureSeeded()`（系統分類種子）只在使用者剛好先開過分類相關頁面時才會跑，跟
 * Account／Category／Budget／Goal／Transaction 的 checkpoint pull sync 是兩條互不保證順序的路。
 * 如果 App 啟動時的背景同步（`syncOrchestrator.ts`）比使用者第一次打開分類頁還早跑，Transaction／
 * Budget 同步當下本地分類鏡像還是空的，`toTransactionMirrorRecord`／budget 明細反查 category_id
 * 全部失敗，被永久寫成「未分類」——之後游標已經推進，delta sync 不會再重新抓那些紀錄，
 * 系統分類事後補種也救不回來。
 *
 * 現在 `syncCategoryFromServer()` 已經在最前面呼叫 `ensureCategoriesSeeded()`，新裝置/新登入不會
 * 再踩到這個競態；這個函式只負責修復「已經中獎」的既有本機資料：系統分類確定就緒後，清掉
 * Budget／Transaction 的游標讓它們下一次做一次全量重拉，藉此重新解析分類參照。每台裝置只修一次
 * （用 `syncMeta` 掛一個非模組用途的完成標記），避免每次同步都白白全量重拉。
 */
const CATEGORY_LINK_REPAIR_MARKER = 'financeCategoryLinkRepairV1'

async function repairMissingCategoryLinksOnce(): Promise<void> {
  const already = await offlineDb.syncMeta.get(CATEGORY_LINK_REPAIR_MARKER)
  if (already) return

  // 系統分類還沒種好就先不標記已修復，維持每次呼叫都重試，等分類就緒那次才真的動手修。
  if (!(await hasSystemCategories())) return

  await offlineDb.syncMeta.delete(SYNC_MODULE_KEY_BUDGET)
  await offlineDb.syncMeta.delete(SYNC_MODULE_KEY_TRANSACTION)
  await offlineDb.syncMeta.put({
    module: CATEGORY_LINK_REPAIR_MARKER,
    lastSyncedAt: new Date().toISOString(),
  })
}
