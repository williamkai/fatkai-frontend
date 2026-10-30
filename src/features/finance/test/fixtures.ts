import type {
  AccountItem,
  BudgetItem,
  BudgetSummaryRead,
  CategoryItem,
  CreateAccountData,
  CreateBudgetData,
  CreateGoalData,
  CreateTransactionData,
  FinanceDashboard,
  GoalItem,
  MonthlyReport,
  TransactionItem,
  TrendReport,
} from '../types'

export function createFinanceAccount(overrides: Partial<AccountItem> = {}): AccountItem {
  return {
    id: 1,
    client_uuid: 'fixture-account-uuid-1',
    name: '日常帳戶',
    account_type: 'bank',
    account_nature: 'asset',
    currency: 'TWD',
    initial_balance: 1000,
    current_balance: 1000,
    note: null,
    credit_card_settings: null,
    parent_id: null,
    is_leaf: true,
    is_bookable: true,
    children_balance_sum: 0,
    family_balance: 1000,
    children: [],
    created_at: '2026-07-25T00:00:00Z',
    updated_at: '2026-07-25T00:00:00Z',
    ...overrides,
  }
}

export function createFinanceCategory(overrides: Partial<CategoryItem> = {}): CategoryItem {
  return {
    id: 3,
    client_uuid: 'fixture-category-uuid-1',
    name: '餐飲',
    category_type: 'expense',
    icon: null,
    color: null,
    sort_order: 1,
    is_system: false,
    parent_id: null,
    parent: null,
    created_at: '2026-07-25T00:00:00Z',
    updated_at: '2026-07-25T00:00:00Z',
    ...overrides,
  }
}

export function createFinanceTransaction(
  overrides: Partial<TransactionItem> = {},
): TransactionItem {
  return {
    id: 9,
    client_uuid: 'fixture-transaction-uuid-1',
    account_id: 1,
    account: {
      id: 1,
      name: '日常帳戶',
      account_type: 'bank',
      currency: 'TWD',
    },
    category_id: 3,
    category: {
      id: 3,
      name: '餐飲',
      icon: null,
      color: null,
    },
    transaction_type: 'expense',
    amount: 120,
    transaction_at: '2026-07-25T04:00:00Z',
    merchant: '午餐店',
    description: null,
    note: null,
    transfer_account_id: null,
    transfer_account: null,
    created_at: '2026-07-25T04:00:00Z',
    updated_at: '2026-07-25T04:00:00Z',
    ...overrides,
  }
}

export function createAccountPayload(): CreateAccountData {
  return {
    name: '薪轉帳戶',
    account_type: 'bank',
    account_nature: 'asset',
    currency: 'TWD',
    initial_balance: '1000',
  }
}

export function createTransactionPayload(): CreateTransactionData {
  return {
    account_id: 1,
    category_id: 3,
    transaction_type: 'expense',
    amount: '120',
    transaction_at: '2026-07-25T04:00:00Z',
    merchant: '午餐店',
  }
}

export function createFinanceBudget(overrides: Partial<BudgetItem> = {}): BudgetItem {
  return {
    id: 5,
    client_uuid: 'fixture-budget-uuid-1',
    name: '每月生活預算',
    period_type: 'monthly',
    billing_start_day: 1,
    total_limit_amount: 20000,
    is_active: true,
    items: [
      {
        id: 51,
        category_id: 3,
        category: {
          id: 3,
          name: '餐飲',
          icon: null,
          color: null,
        },
        limit_amount: 8000,
      },
    ],
    created_at: '2026-07-01T00:00:00Z',
    updated_at: '2026-07-25T00:00:00Z',
    ...overrides,
  }
}

export function createBudgetSummary(overrides: Partial<BudgetSummaryRead> = {}): BudgetSummaryRead {
  const budget = createFinanceBudget()
  const item = budget.items[0]
  if (!item) throw new Error('Default budget fixture must contain a category item')
  return {
    budget,
    period_start: '2026-07-01',
    period_end: '2026-07-31',
    total_limit: 20000,
    total_spent: 6000,
    total_remaining: 14000,
    is_over_total: false,
    items: [
      {
        category_id: 3,
        category: item.category,
        limit_amount: 8000,
        spent_amount: 3000,
        remaining_amount: 5000,
        is_over_budget: false,
      },
    ],
    ...overrides,
  }
}

export function createBudgetPayload(): CreateBudgetData {
  return {
    name: '每月生活預算',
    period_type: 'monthly',
    billing_start_day: 1,
    total_limit_amount: '20000',
    items: [{ category_id: 3, limit_amount: '8000' }],
  }
}

export function createFinanceGoal(overrides: Partial<GoalItem> = {}): GoalItem {
  return {
    id: 8,
    client_uuid: 'fixture-goal-uuid-1',
    name: '旅遊基金',
    target_amount: 100000,
    current_amount: 25000,
    linked_account_id: 1,
    linked_account: {
      id: 1,
      name: '日常帳戶',
      account_type: 'bank',
      currency: 'TWD',
    },
    target_date: '2027-01-31',
    status: 'active',
    note: null,
    progress_percentage: 25,
    created_at: '2026-07-01T00:00:00Z',
    updated_at: '2026-07-25T00:00:00Z',
    ...overrides,
  }
}

export function createGoalPayload(): CreateGoalData {
  return {
    name: '旅遊基金',
    target_amount: '100000',
    linked_account_id: 1,
    target_date: '2027-01-31',
  }
}

export function createMonthlyReport(overrides: Partial<MonthlyReport> = {}): MonthlyReport {
  return {
    year: 2026,
    month: 7,
    total_income: 60000,
    total_expense: 30000,
    balance: 30000,
    income_breakdown: [],
    expense_breakdown: [],
    ...overrides,
  }
}

export function createTrendReport(overrides: Partial<TrendReport> = {}): TrendReport {
  return {
    months: [
      {
        year: 2026,
        month: 7,
        income: 60000,
        expense: 30000,
        balance: 30000,
      },
    ],
    ...overrides,
  }
}

export function createFinanceDashboard(
  overrides: Partial<FinanceDashboard> = {},
): FinanceDashboard {
  return {
    net_worth: 1000,
    monthly_income: 60000,
    monthly_expense: 30000,
    monthly_balance: 30000,
    accounts: [createFinanceAccount()],
    recent_transactions: [createFinanceTransaction()],
    active_budgets: [createBudgetSummary()],
    active_goals: [createFinanceGoal()],
    ...overrides,
  }
}
