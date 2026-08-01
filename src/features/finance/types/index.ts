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
  updated_at: string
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
  name: string
  category_type: CategoryType
  icon: string | null
  color: string | null
  sort_order: number
  is_system: boolean
  parent_id: number | null
  parent: CategoryBriefRead | null
  created_at: string
  updated_at: string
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
  icon?: string
  color?: string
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
  updated_at: string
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
  /** 僅 Local-Only 回填推送時提供，供後端做 client_uuid 冪等建立；一般線上路徑不送此欄位 */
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

export interface TransactionQueryParams {
  account_id?: number
  category_id?: number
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
  name: string
  period_type: BudgetPeriodType
  billing_start_day: number
  /** API `ApiDecimal` → JSON number；null = 不限制 */
  total_limit_amount: number | null
  is_active: boolean
  items: BudgetItemRead[]
  created_at: string
  updated_at: string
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
  name: string
  /** API `ApiDecimal` → JSON number */
  target_amount: number
  current_amount: number
  linked_account_id: number
  linked_account: AccountBriefRead
  target_date: string | null
  status: GoalStatus
  note: string | null
  progress_percentage: number
  created_at: string
  updated_at: string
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
