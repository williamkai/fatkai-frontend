/**
 * Pull sync：把伺服器上有異動（含已關閉/刪除）的資料分頁抓回來，寫進本地鏡像。同一套「整輪成功才
 * 保存完成游標」邏輯，見 offline/sync/pullSyncCursor.ts 與 body-metric 的 pullSync.ts。Account／
 * Category／Budget／Goal／Transaction 五個子項目全部接上這條路徑，各自獨立游標與互斥鎖。
 *
 * 帳戶的「關閉」（POST /accounts/{id}/close）跟一般刪除是同一套後端機制（設定 deleted_at），
 * 但帳戶跟其他子項目不同：deleted_at 非 null 時保留那一列並標成 isClosed（跟本機模式封存同一個欄位），
 * 不整列移除——後端交易列表仍會列出已封存帳戶底下的歷史交易，本機若把帳戶刪掉，交易就找不到帳戶而
 * 從畫面消失。帳戶清單／儀表板會自己濾掉 isClosed，「重新啟用」則是下次同步時 isClosed 改回 false。
 */
import { offlineDb } from '@/offline/storage/db'
import { createPagedPullSync, type ApplyItemOutcome } from '@/offline/sync/pullSyncCursor'

import {
  financeAccountAPI,
  financeBudgetAPI,
  financeCategoryAPI,
  financeGoalAPI,
  financeTransactionAPI,
} from '../api'
import type {
  AccountItem,
  AccountSyncItem,
  BudgetItem,
  BudgetSyncItem,
  CategoryItem,
  CategorySyncItem,
  GoalItem,
  GoalSyncItem,
  TransactionItem,
  TransactionSyncItem,
} from '../types'
import {
  applyServerItem as applyAccountServerItem,
  getByServerId as getAccountByServerId,
} from './accountRepository'
import {
  applyServerItem as applyCategoryServerItem,
  ensureSeeded as ensureCategoriesSeeded,
  getByServerId as getCategoryByServerId,
  hasSystemCategories,
} from './categoryRepository'
import { applyServerItem as applyBudgetServerItem } from './budgetRepository'
import { applyServerItem as applyGoalServerItem } from './goalRepository'
import { applyServerItem as applyTransactionServerItem } from './transactionRepository'
import type {
  FinanceAccountMirrorRecord,
  FinanceBudgetMirrorRecord,
  FinanceCategoryMirrorRecord,
  FinanceGoalMirrorRecord,
  FinanceTransactionMirrorRecord,
} from './types'

// ─────────────────────────────────────────────────────────────────────────
// Account
// ─────────────────────────────────────────────────────────────────────────

export const SYNC_MODULE_KEY = 'financeAccount'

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
    parentServerId: item.parent_id ?? null,
    // create/update 等一般回應不會是已封存帳戶；pull sync 的 deleted_at 由 applyAccountItem 另外處理。
    isClosed: false,
    syncStatus: 'synced',
  }
}

async function applyAccountItem(item: AccountSyncItem): Promise<ApplyItemOutcome> {
  // deleted_at 不傳給共用 helper（那會整列刪除），改成寫入 isClosed，見檔案頂部說明
  return applyAccountServerItem(item.client_uuid, null, async () => ({
    ...toMirrorRecord(item),
    isClosed: item.deleted_at !== null,
  }))
}

const accountPagedSync = createPagedPullSync<AccountSyncItem>({
  metaKey: SYNC_MODULE_KEY,
  fetchPage: (params) => financeAccountAPI.sync(params),
  applyItem: applyAccountItem,
})

/** 依游標分頁抓到抓完為止；資料量再大也是同一套邏輯，不特別區分首次或例行同步。 */
export const syncFromServer = accountPagedSync.syncFromServer

// ─────────────────────────────────────────────────────────────────────────
// Category（只同步「使用者自訂」分類，系統分類走 categoryRepository.ts::ensureSeeded 的全量種子）
// ─────────────────────────────────────────────────────────────────────────

export const SYNC_MODULE_KEY_CATEGORY = 'financeCategory'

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

async function applyCategoryItem(item: CategorySyncItem): Promise<ApplyItemOutcome> {
  return applyCategoryServerItem(item.client_uuid, item.deleted_at, async () =>
    toCategoryMirrorRecord(item),
  )
}

/** 種系統分類 + 修復斷鏈參照；不受游標是否落後影響，syncOrchestrator 每次都會嘗試呼叫一次
 *  （見 checkAndSyncAllModules），修復好的裝置游標已追上伺服器、不會再進到 syncFromServer()。 */
export async function ensureCategoryLinksRepaired(): Promise<void> {
  await ensureCategoriesSeeded()
  await repairMissingCategoryLinksOnce()
}

const categoryPagedSync = createPagedPullSync<CategorySyncItem>({
  metaKey: SYNC_MODULE_KEY_CATEGORY,
  fetchPage: (params) => financeCategoryAPI.sync(params),
  applyItem: applyCategoryItem,
})

export async function syncCategoryFromServer(options?: { forceFull?: boolean }): Promise<void> {
  // 系統分類一定要先種好，Budget／Transaction 待會反查 category_id → 本地 clientUuid 才找得到；
  // 順便修復「分類還沒種好前就已經同步過」留下的斷鏈參照，見檔案底部 repairMissingCategoryLinksOnce()。
  await ensureCategoryLinksRepaired()
  await categoryPagedSync.syncFromServer(options)
}

// ─────────────────────────────────────────────────────────────────────────
// Budget
// ─────────────────────────────────────────────────────────────────────────

export const SYNC_MODULE_KEY_BUDGET = 'financeBudget'

/** items 的 category_id 反查本地分類 clientUuid；本機還沒有對應分類（理論上 Category 已經先
 *  同步過，這裡只是防禦）就跳過該筆明細，不讓整個預算映射失敗——只影響單一明細，不影響預算本身
 *  是否視為完整套用，跟下面 Goal／Transaction「整筆記錄都反查不到依賴」的情境不同。 */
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

async function applyBudgetItem(item: BudgetSyncItem): Promise<ApplyItemOutcome> {
  return applyBudgetServerItem(item.client_uuid, item.deleted_at, () => toBudgetMirrorRecord(item))
}

const budgetPagedSync = createPagedPullSync<BudgetSyncItem>({
  metaKey: SYNC_MODULE_KEY_BUDGET,
  fetchPage: (params) => financeBudgetAPI.sync(params),
  applyItem: applyBudgetItem,
})

export const syncBudgetFromServer = budgetPagedSync.syncFromServer

// ─────────────────────────────────────────────────────────────────────────
// Goal
// ─────────────────────────────────────────────────────────────────────────

export const SYNC_MODULE_KEY_GOAL = 'financeGoal'

/** 只用到 base item 就有的欄位，接受 GoalSyncItem 或 create/update 回應的 GoalItem 皆可，供
 *  useFinanceGoals.ts 線上直送成功後直接映射寫入本地鏡像用，不用再多打一次 /sync。linked_account_id
 *  反查不到本地帳戶（理論上 Account 已經先同步過，這裡只是防禦）就回傳 null，呼叫端視為整筆未完整
 *  套用（見 applyGoalItem），不能把「略過這筆、後面時間更新的資料當成整輪完成」。 */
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

async function applyGoalItem(item: GoalSyncItem): Promise<ApplyItemOutcome> {
  return applyGoalServerItem(item.client_uuid, item.deleted_at, async () => {
    const record = await toGoalMirrorRecord(item)
    if (!record) {
      console.warn('[finance] 目標綁定的帳戶尚未同步到本機，先略過這筆目標', item.linked_account_id)
    }
    return record
  })
}

const goalPagedSync = createPagedPullSync<GoalSyncItem>({
  metaKey: SYNC_MODULE_KEY_GOAL,
  fetchPage: (params) => financeGoalAPI.sync(params),
  applyItem: applyGoalItem,
})

export const syncGoalFromServer = goalPagedSync.syncFromServer

// ─────────────────────────────────────────────────────────────────────────
// Transaction
// ─────────────────────────────────────────────────────────────────────────

export const SYNC_MODULE_KEY_TRANSACTION = 'financeTransaction'

/** 只用到 base item 就有的欄位，接受 TransactionSyncItem 或 create/update 回應的 TransactionItem
 *  皆可，供 useFinanceTransactions.ts 線上直送成功後直接映射寫入本地鏡像用，不用再多打一次 /sync。
 *  account_id 反查不到本地帳戶（理論上 Account 已經先同步過，這裡只是防禦）就回傳 null，呼叫端
 *  視為整筆未完整套用（見 applyTransactionItem）；category_id／transfer_account_id 反查不到就當作
 *  null（分類可能已被刪除，轉入帳戶理論上不會發生，一樣防禦性處理，不影響整筆是否完整）。 */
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

async function applyTransactionItem(item: TransactionSyncItem): Promise<ApplyItemOutcome> {
  return applyTransactionServerItem(item.client_uuid, item.deleted_at, async () => {
    const record = await toTransactionMirrorRecord(item)
    if (!record) {
      console.warn('[finance] 交易涉及的帳戶尚未同步到本機，先略過這筆交易', item.account_id)
    }
    return record
  })
}

const transactionPagedSync = createPagedPullSync<TransactionSyncItem>({
  metaKey: SYNC_MODULE_KEY_TRANSACTION,
  fetchPage: (params) => financeTransactionAPI.sync(params),
  applyItem: applyTransactionItem,
})

export const syncTransactionFromServer = transactionPagedSync.syncFromServer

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
