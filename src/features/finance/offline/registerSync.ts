/**
 * 向 core/offline/syncOrchestrator.ts 註冊 Finance 模組的同步進入點。由 routes.ts
 * 以 side-effect import 觸發，見該檔案開頭註解。
 *
 * Finance 底下有 5 個獨立子項目（帳戶/分類/預算/目標/交易），對外只有一個 ModuleCode.FINANCE，
 * 依 FK 依賴順序處理：Account／Category 是互相獨立的根節點，Budget／Goal 依賴它們，
 * Transaction 依賴 Account／Category 且獨立於 Budget／Goal，所以排最後。
 */
import { registerModuleSync } from '@/core/offline/syncOrchestrator'
import { SystemModuleCode } from '@/core/types'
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

registerModuleSync(SystemModuleCode.FINANCE, {
  subs: [
    { metaKey: ACCOUNT_META_KEY, subResourceKey: 'account', syncFromServer: syncAccountFromServer },
    {
      metaKey: CATEGORY_META_KEY,
      subResourceKey: 'category',
      syncFromServer: syncCategoryFromServer,
    },
    { metaKey: BUDGET_META_KEY, subResourceKey: 'budget', syncFromServer: syncBudgetFromServer },
    { metaKey: GOAL_META_KEY, subResourceKey: 'goal', syncFromServer: syncGoalFromServer },
    {
      metaKey: TRANSACTION_META_KEY,
      subResourceKey: 'transaction',
      syncFromServer: syncTransactionFromServer,
    },
  ],
  pushPending: pushAllPendingFinance,
  ensureRepaired: ensureCategoryLinksRepaired,
  requiresPwaStandalone: true,
})
