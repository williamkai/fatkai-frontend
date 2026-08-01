import type {
  AccountNature,
  AccountType,
  BudgetPeriodType,
  CategoryType,
  GoalStatus,
} from '../types'

/**
 * Finance 的 Local-Only 資料生命週期跟其他 Cloud-Synced 模組不同：
 * - `local`：純本機建立，從未打算送到伺服器（`local_only_forced`／`local_only_by_choice` 期間新增的資料）。
 * - `pending_push`：使用者剛把同步開關打開，這筆本機資料正排隊等第一次回填推送（見 offline/backfill.ts）。
 * - `synced`：已成功推上伺服器（回填完成後）。之後不再由本機畫面讀取——`synced` 模式一律直接走既有線上
 *   API（見 useFinanceAccessMode.ts 的設計說明），本機列只是保留一份「回填當下」的快照，避免使用者
 *   之後把同步關掉時整批資料憑空消失。
 */
export type FinanceLocalSyncStatus = 'local' | 'pending_push' | 'synced'

export interface OfflineAccountInput {
  name: string
  accountType: AccountType
  accountNature: AccountNature
  currency: string
  initialBalance: number
  note: string | null
  creditCardSettings: {
    creditLimit: number | null
    billingDay: number | null
    paymentDueDay: number | null
  } | null
}

/**
 * v1 Local-Only 範圍不含帳戶階層（parent/child、分割）——這塊牽涉 family_balance／leaf 驗證等
 * 較複雜的規則，多數人離線記帳用不到，先不做（見 README／功能文件的已知限制）。
 */
export interface FinanceAccountMirrorRecord extends OfflineAccountInput {
  clientUuid: string
  serverId: number | null
  currentBalance: number
  isClosed: boolean
  syncStatus: FinanceLocalSyncStatus
}

export interface OfflineCategoryInput {
  name: string
  categoryType: CategoryType
  icon: string | null
  color: string | null
}

export interface FinanceCategoryMirrorRecord extends OfflineCategoryInput {
  clientUuid: string
  serverId: number | null
  /** 本機沒有真正的系統分類（沒權限的裝置連 API 都打不到，見 defaultCategories.ts），一律 false */
  isSystem: boolean
  syncStatus: FinanceLocalSyncStatus
}

export interface OfflineTransactionInput {
  accountClientUuid: string
  categoryClientUuid: string | null
  transactionType: 'income' | 'expense' | 'transfer' | 'adjustment_add' | 'adjustment_sub'
  amount: number
  transactionAt: string
  merchant: string | null
  description: string | null
  note: string | null
  transferAccountClientUuid: string | null
}

export interface FinanceTransactionMirrorRecord extends OfflineTransactionInput {
  clientUuid: string
  serverId: number | null
  syncStatus: FinanceLocalSyncStatus
}

export interface OfflineBudgetItemInput {
  categoryClientUuid: string
  limitAmount: number
}

/** items 整批內嵌（非獨立 table）：預算明細本來就整批取代，不需要獨立查詢/引用，比照後端 BudgetRead.items 內嵌設計 */
export interface OfflineBudgetInput {
  name: string
  periodType: BudgetPeriodType
  billingStartDay: number
  totalLimitAmount: number | null
  isActive: boolean
  items: OfflineBudgetItemInput[]
}

export interface FinanceBudgetMirrorRecord extends OfflineBudgetInput {
  clientUuid: string
  serverId: number | null
  syncStatus: FinanceLocalSyncStatus
}

export interface OfflineGoalInput {
  name: string
  targetAmount: number
  linkedAccountClientUuid: string
  targetDate: string | null
  note: string | null
}

/**
 * `status` 是使用者最後寫入的值；讀取時 active/completed 會依連結帳戶的即時餘額重新推導
 * （見 offline/linkedGoalSync.ts），archived 是使用者手動設定、不會被自動推翻。
 */
export interface FinanceGoalMirrorRecord extends OfflineGoalInput {
  clientUuid: string
  serverId: number | null
  status: GoalStatus
  syncStatus: FinanceLocalSyncStatus
}
