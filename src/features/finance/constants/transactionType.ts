import type { TransactionType } from '../types'

export interface TransactionTypeDisplay {
  label: string
  color: string
  icon: string
  bg: string
}

/** 交易類型的標籤／顏色／圖示對照表，供交易列表、儀表板共用 */
export const TRANSACTION_TYPE_DISPLAY_MAP: Record<TransactionType, TransactionTypeDisplay> = {
  income: {
    label: '收入',
    color: 'text-green-600 dark:text-green-400',
    icon: '↑',
    bg: 'bg-green-100 dark:bg-green-900/30',
  },
  expense: {
    label: '支出',
    color: 'text-red-500 dark:text-red-400',
    icon: '↓',
    bg: 'bg-red-100 dark:bg-red-900/30',
  },
  transfer: {
    label: '轉帳',
    color: 'text-blue-500 dark:text-blue-400',
    icon: '⇄',
    bg: 'bg-blue-100 dark:bg-blue-900/30',
  },
  adjustment_add: {
    label: '調整增加',
    color: 'text-teal-600 dark:text-teal-400',
    icon: '▲',
    bg: 'bg-teal-100 dark:bg-teal-900/30',
  },
  adjustment_sub: {
    label: '調整減少',
    color: 'text-orange-500 dark:text-orange-400',
    icon: '▼',
    bg: 'bg-orange-100 dark:bg-orange-900/30',
  },
}

/** 金額正負號：收入／調整增加為 +，支出／調整減少為 -，轉帳無正負號 */
export const TRANSACTION_AMOUNT_SIGN: Record<TransactionType, '' | '+' | '-'> = {
  income: '+',
  expense: '-',
  transfer: '',
  adjustment_add: '+',
  adjustment_sub: '-',
}

/**
 * 交易類型選擇器的強調色。必須是 6 位十六進位：表單會在後面附加 `18` 當作半透明底色
 * （`${color}18`），無法改成 CSS 變數；集中在這裡讓色碼有單一來源。
 */
export const TRANSACTION_TYPE_ACCENT_COLORS: Record<TransactionType, string> = {
  expense: '#ef4444',
  income: '#10b981',
  transfer: '#3b82f6',
  adjustment_add: '#14b8a6',
  adjustment_sub: '#f97316',
}
