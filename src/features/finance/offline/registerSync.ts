/**
 * 向 offline/sync/syncOrchestrator.ts 註冊 Finance 模組的同步進入點。由 routes.ts
 * 以 side-effect import 觸發，見該檔案開頭註解。
 *
 * Finance 底下有 5 個獨立子項目（帳戶/分類/預算/目標/交易），對外只有一個 ModuleCode.FINANCE，
 * 依 FK 依賴順序處理：Account／Category 是互相獨立的根節點，Budget／Goal 依賴它們，
 * Transaction 依賴 Account／Category 且獨立於 Budget／Goal，所以排最後。
 */
import { registerModuleSync } from '@/offline/sync/syncOrchestrator'
import { SystemModuleCode } from '@/core/types'
import { listPending as listPendingAccounts } from './accountRepository'
import { listPending as listPendingBudgets } from './budgetRepository'
import { listPending as listPendingCategories } from './categoryRepository'
import { listPending as listPendingGoals } from './goalRepository'
import {
  ensureCategoryLinksRepaired,
  SYNC_MODULE_KEY as ACCOUNT_META_KEY,
  SYNC_MODULE_KEY_BUDGET as BUDGET_META_KEY,
  SYNC_MODULE_KEY_CATEGORY as CATEGORY_META_KEY,
  SYNC_MODULE_KEY_GOAL as GOAL_META_KEY,
  SYNC_MODULE_KEY_TRANSACTION as TRANSACTION_META_KEY,
  syncBudgetFromServer,
  syncCategoryFromServer,
  syncFromServer as syncAccountFromServer,
  syncGoalFromServer,
  syncTransactionFromServer,
} from './pullSync'
import { pushAllPendingFinance } from './pushQueue'
import { listPending as listPendingTransactions } from './transactionRepository'

registerModuleSync(SystemModuleCode.FINANCE, {
  subs: [
    {
      metaKey: ACCOUNT_META_KEY,
      subResourceKey: 'account',
      syncFromServer: syncAccountFromServer,
      listPending: listPendingAccounts,
      runFullResync: () => syncAccountFromServer({ forceFull: true }),
    },
    {
      metaKey: CATEGORY_META_KEY,
      subResourceKey: 'category',
      syncFromServer: syncCategoryFromServer,
      listPending: listPendingCategories,
      runFullResync: () => syncCategoryFromServer({ forceFull: true }),
    },
    {
      metaKey: BUDGET_META_KEY,
      subResourceKey: 'budget',
      syncFromServer: syncBudgetFromServer,
      listPending: listPendingBudgets,
      runFullResync: () => syncBudgetFromServer({ forceFull: true }),
    },
    {
      metaKey: GOAL_META_KEY,
      subResourceKey: 'goal',
      syncFromServer: syncGoalFromServer,
      listPending: listPendingGoals,
      runFullResync: () => syncGoalFromServer({ forceFull: true }),
    },
    {
      metaKey: TRANSACTION_META_KEY,
      subResourceKey: 'transaction',
      syncFromServer: syncTransactionFromServer,
      listPending: listPendingTransactions,
      runFullResync: () => syncTransactionFromServer({ forceFull: true }),
    },
  ],
  pushPending: pushAllPendingFinance,
  ensureRepaired: ensureCategoryLinksRepaired,
  requiresPwaStandalone: true,
})
