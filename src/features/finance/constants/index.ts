/** accounts/budgets/categories/goals 皆為 load-all 風格（無分頁 UI），一次取足即可 */
export const FINANCE_LOAD_ALL_PER_PAGE = 100

/** 對齊 fatkai-api：FINANCE_BUDGET_ITEMS_MAX（L-SP3-01） */
export const FINANCE_BUDGET_ITEMS_MAX = 100

/** 對齊 fatkai-api finance schemas 的 max_length（C-X03-1）；本機模式延後到同步才會被後端 422 擋下 */
export const FINANCE_NAME_MAX_LENGTH = 100
export const FINANCE_NOTE_MAX_LENGTH = 500
export const FINANCE_MERCHANT_MAX_LENGTH = 300
export const FINANCE_TRANSACTION_TEXT_MAX_LENGTH = 1000
