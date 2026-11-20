// ============================================================
// 通用 Enum / Union 型別
// ============================================================

export type AccountType =
  | 'cash'
  | 'bank'
  | 'ewallet'
  | 'credit_card'
  | 'loan'
  | 'investment'
  | 'savings'
export type AccountNature = 'asset' | 'liability'
export type CategoryType = 'income' | 'expense'
export type TransactionType =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'adjustment_add'
  | 'adjustment_sub'
export type GoalStatus = 'active' | 'completed' | 'archived'
export type BudgetPeriodType = 'monthly' | 'yearly'

// ============================================================
// 帳戶（Account）
// ============================================================

export interface CreditCardSettingsCreate {
  credit_limit?: string | null
  billing_day?: number | null
  payment_due_day?: number | null
  default_payment_account_id?: number | null
}

export interface CreditCardSettingsRead {
  id: number
  credit_limit: number | null
  billing_day: number | null
  payment_due_day: number | null
  default_payment_account_id: number | null
}

/** 嵌套於交易、儀表板回傳的帳戶摘要 */
export interface AccountBriefRead {
  id: number
  name: string
  account_type: AccountType
  currency: string
}

export interface AccountItem {
  id: number
  /** 每個帳戶的穩定身分，不管線上線下建立都保證有（見 SyncUUIDMixin），本地鏡像拿它當主鍵 */
  client_uuid: string
  name: string
  account_type: AccountType
  account_nature: AccountNature
  currency: string
  /** API `ApiDecimal` → JSON number */
  initial_balance: number
  current_balance: number
  note: string | null
  credit_card_settings: CreditCardSettingsRead | null
  parent_id: number | null
  is_leaf: boolean
  is_bookable: boolean
  children_balance_sum: number
  family_balance: number
  children: AccountBriefRead[]
  created_at: string
  /** 供 Pull sync 判斷「有沒有更新」的游標欄位 */
  updated_at: string
}

/** `GET /v1/finance/accounts/sync` 專用：多帶 deleted_at，非 null 代表這筆已被刪除。v1 Local-Only
 *  不支援帳戶階層，後端不會重算 is_leaf/family_balance/children，本地鏡像也不使用這幾個欄位。 */
export interface AccountSyncItem extends AccountItem {
  deleted_at: string | null
}

export interface AccountSyncParams {
  /** 上次同步游標（ISO 時間字串）；省略代表本機尚無本地鏡像，取全部歷史 */
  since?: string
  /** keyset 游標：與 since 併用，取 (updated_at, id) 大於此組合的資料（忽略 page） */
  after_id?: number
  page?: number
  per_page?: number
}

export interface CreateAccountData {
  name: string
  account_type: AccountType
  account_nature?: AccountNature
  currency?: string
  initial_balance?: string
  note?: string
  parent_id?: number | null
  credit_card_settings?: CreditCardSettingsCreate
  /** 僅 Local-Only 回填推送時提供，供後端做 client_uuid 冪等建立；一般線上路徑不送此欄位 */
  client_uuid?: string
}

export interface UpdateAccountData {
  name?: string
  note?: string
  credit_card_settings?: CreditCardSettingsCreate | null
}

export interface CloseAccountData {
  transfer_to_account_id?: number
}

export interface PartitionAccountData {
  name: string
  note?: string
  allocate_amount?: string
}

/** AccountPartitionDialog 表單送出的原始欄位（allocateAmount 為表單命名，經 composable 轉為 API 的 allocate_amount） */
export interface AccountPartitionSubmitPayload {
  name: string
  note?: string
  allocateAmount?: string
}

export interface AccountQueryParams {
  page?: number
  per_page?: number
}

// ============================================================
// 分類（Category）
// ============================================================

/** 嵌套於交易、預算回傳的分類摘要 */
export interface CategoryBriefRead {
  id: number
  name: string
  icon: string | null
  color: string | null
}

export interface CategoryItem {
  id: number
  /** 每個自訂分類的穩定身分，不管線上線下建立都保證有（見 SyncUUIDMixin），本地鏡像拿它當主鍵 */
  client_uuid: string
  name: string
  category_type: CategoryType
  icon: string | null
  color: string | null
  sort_order: number
  is_system: boolean
  parent_id: number | null
  parent: CategoryBriefRead | null
  created_at: string
  /** 供 Pull sync 判斷「有沒有更新」的游標欄位 */
  updated_at: string
}

/** `GET /v1/finance/categories/sync` 專用：多帶 deleted_at，非 null 代表這筆已被刪除。
 *  只回傳「使用者自訂」分類，不含系統分類——系統分類請改用 listDefaults()。 */
export interface CategorySyncItem extends CategoryItem {
  deleted_at: string | null
}

export interface CategorySyncParams {
  /** 上次同步游標（ISO 時間字串）；省略代表本機尚無本地鏡像，取全部歷史 */
  since?: string
  /** keyset 游標：與 since 併用，取 (updated_at, id) 大於此組合的資料（忽略 page） */
  after_id?: number
  page?: number
  per_page?: number
}

export interface CreateCategoryData {
  name: string
  category_type: CategoryType
  parent_id?: number
  icon?: string
  color?: string
  sort_order?: number
  /** 僅 Local-Only 回填推送時提供，供後端做 client_uuid 冪等建立；一般線上路徑不送此欄位 */
  client_uuid?: string
}

export interface UpdateCategoryData {
  name?: string
  /** `null` 清除圖示（後端 PATCH 支援）；省略代表不變 */
  icon?: string | null
  color?: string | null
  sort_order?: number
}

export interface CategoryQueryParams {
  category_type?: CategoryType
  page?: number
  per_page?: number
}

// ============================================================
// 交易（Transaction）
// ============================================================

export interface TransactionItem {
  id: number
  /** 每筆交易的穩定身分，不管線上線下建立都保證有（見 SyncUUIDMixin），本地鏡像拿它當主鍵 */
  client_uuid: string
  account_id: number
  account: AccountBriefRead
  category_id: number | null
  category: CategoryBriefRead | null
  transaction_type: TransactionType
  /** API `ApiDecimal` → JSON number */
  amount: number
  transaction_at: string
  merchant: string | null
  description: string | null
  note: string | null
  transfer_account_id: number | null
  transfer_account: AccountBriefRead | null
  created_at: string
  /** 供 Pull sync 判斷「有沒有更新」的游標欄位 */
  updated_at: string
  /** 僅讀本機鏡像時帶入：`pending` 待同步、`blocked` 被伺服器擋下需手動重試；已同步或線上資料不帶 */
  local_sync_state?: 'pending' | 'blocked'
}

/** `GET /v1/finance/transactions/sync` 專用：多帶 deleted_at，非 null 代表這筆已被刪除。 */
export interface TransactionSyncItem extends TransactionItem {
  deleted_at: string | null
}

export interface TransactionSyncParams {
  since?: string
  /** keyset 游標：與 since 併用，取 (updated_at, id) 大於此組合的資料（忽略 page） */
  after_id?: number
  page?: number
  per_page?: number
}

export interface CreateTransactionData {
  account_id: number
  category_id?: number | null
  transaction_type: TransactionType
  amount: string
  transaction_at: string
  merchant?: string
  description?: string
  note?: string
  transfer_account_id?: number | null
  /**
   * 供後端以 client_uuid 做冪等建立：Local-Only 回填推送，以及線上「新增交易」表單——同一次開啟的表單
   * 失敗後重送沿用同一個 UUID，不會重複建立交易。
   */
  client_uuid?: string
}

export interface UpdateTransactionData {
  amount?: string
  transaction_at?: string
  merchant?: string
  description?: string
  note?: string
  category_id?: number
}

/** 報表「明細」抽屜的查詢條件：一個分類在某區間內的收入或支出 */
export interface CategoryTransactionFilter {
  categoryId: number
  categoryName: string
  transactionType: 'income' | 'expense'
  startDate: string
  endDate: string
}

export interface TransactionQueryParams {
  account_id?: number
  category_id?: number
  /** category_id 為父分類時是否包含子分類的交易（後端預設 true）；報表明細傳 false 以對上報表單列金額 */
  include_child_categories?: boolean
  transaction_type?: TransactionType
  start_date?: string
  end_date?: string
  page?: number
  per_page?: number
}

// ============================================================
// 預算（Budget）
// ============================================================

export interface BudgetItemCreate {
  category_id: number
  limit_amount: string
}

export interface BudgetItemRead {
  id: number
  category_id: number
  category: CategoryBriefRead
  /** API `ApiDecimal` → JSON number */
  limit_amount: number
}

export interface BudgetItem {
  id: number
  /** 每筆預算的穩定身分，不管線上線下建立都保證有（見 SyncUUIDMixin），本地鏡像拿它當主鍵 */
  client_uuid: string
  name: string
  period_type: BudgetPeriodType
  billing_start_day: number
  /** API `ApiDecimal` → JSON number；null = 不限制 */
  total_limit_amount: number | null
  is_active: boolean
  items: BudgetItemRead[]
  created_at: string
  /** 供 Pull sync 判斷「有沒有更新」的游標欄位 */
  updated_at: string
}

/** `GET /v1/finance/budgets/sync` 專用：多帶 deleted_at，非 null 代表這筆已被刪除。 */
export interface BudgetSyncItem extends BudgetItem {
  deleted_at: string | null
}

export interface BudgetSyncParams {
  /** 上次同步游標（ISO 時間字串）；省略代表本機尚無本地鏡像，取全部歷史 */
  since?: string
  /** keyset 游標：與 since 併用，取 (updated_at, id) 大於此組合的資料（忽略 page） */
  after_id?: number
  page?: number
  per_page?: number
}

export interface BudgetItemSummaryRead {
  category_id: number
  category: CategoryBriefRead
  limit_amount: number
  spent_amount: number
  remaining_amount: number
  is_over_budget: boolean
}

export interface BudgetSummaryRead {
  budget: BudgetItem
  period_start: string
  period_end: string
  total_limit: number | null
  total_spent: number
  total_remaining: number | null
  is_over_total: boolean
  items: BudgetItemSummaryRead[]
}

export interface CreateBudgetData {
  name: string
  period_type?: BudgetPeriodType
  billing_start_day?: number
  total_limit_amount?: string
  is_active?: boolean
  items?: BudgetItemCreate[]
  /** 僅 Local-Only 回填推送時提供，供後端做 client_uuid 冪等建立；一般線上路徑不送此欄位 */
  client_uuid?: string
}

export interface UpdateBudgetData {
  name?: string
  billing_start_day?: number
  /** null = 清除總上限（不限制） */
  total_limit_amount?: string | null
  is_active?: boolean
  items?: BudgetItemCreate[]
}

export interface BudgetQueryParams {
  is_active?: boolean
  page?: number
  per_page?: number
}

// ============================================================
// 目標（Goal）
// ============================================================

export interface GoalItem {
  id: number
  /** 每筆目標的穩定身分，不管線上線下建立都保證有（見 SyncUUIDMixin），本地鏡像拿它當主鍵 */
  client_uuid: string
  name: string
  /** API `ApiDecimal` → JSON number */
  target_amount: number
  current_amount: number
  linked_account_id: number
  linked_account: AccountBriefRead | null
  target_date: string | null
  status: GoalStatus
  note: string | null
  progress_percentage: number
  created_at: string
  /** 供 Pull sync 判斷「有沒有更新」的游標欄位 */
  updated_at: string
}

/** `GET /v1/finance/goals/sync` 專用：多帶 deleted_at，非 null 代表這筆已被刪除。 */
export interface GoalSyncItem extends GoalItem {
  deleted_at: string | null
}

export interface GoalSyncParams {
  since?: string
  /** keyset 游標：與 since 併用，取 (updated_at, id) 大於此組合的資料（忽略 page） */
  after_id?: number
  page?: number
  per_page?: number
}

export interface CreateGoalData {
  name: string
  target_amount: string
  linked_account_id: number
  target_date?: string
  note?: string
  /** 僅 Local-Only 回填推送時提供，供後端做 client_uuid 冪等建立；一般線上路徑不送此欄位 */
  client_uuid?: string
}

export interface UpdateGoalData {
  name?: string
  target_amount?: string
  linked_account_id?: number
  target_date?: string | null
  note?: string
  status?: GoalStatus
}

export interface GoalQueryParams {
  status?: GoalStatus
  page?: number
  per_page?: number
}

// ============================================================
// 報表（Report）
// ============================================================

export interface CategoryBreakdownItem {
  category_id: number | null
  category_name: string
  category_icon: string | null
  category_color: string | null
  /** API `ApiDecimal` → JSON number */
  amount: number
  percentage: number
}

export interface MonthlyReport {
  year: number
  month: number
  total_income: number
  total_expense: number
  balance: number
  income_breakdown: CategoryBreakdownItem[]
  expense_breakdown: CategoryBreakdownItem[]
}

export interface MonthTrendItem {
  year: number
  month: number
  income: number
  expense: number
  balance: number
}

export interface TrendReport {
  months: MonthTrendItem[]
}

export interface MonthlyReportParams {
  year: number
  month: number
}

export interface TrendReportParams {
  months?: number
}

// ============================================================
// 儀表板（Dashboard）
// ============================================================

export interface FinanceDashboard {
  /** API `ApiDecimal` → JSON number */
  net_worth: number
  monthly_income: number
  monthly_expense: number
  monthly_balance: number
  accounts: AccountItem[]
  recent_transactions: TransactionItem[]
  active_budgets: BudgetSummaryRead[]
  active_goals: GoalItem[]
}
