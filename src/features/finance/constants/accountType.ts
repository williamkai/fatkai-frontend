import type { AccountType } from '../types'

export interface AccountTypeDisplay {
  icon: string
  label: string
  color: string
  bg: string
}

/** 帳戶類型的圖示／標籤／顏色對照表，供帳戶卡片、表單、儀表板共用 */
export const ACCOUNT_TYPE_DISPLAY_MAP: Record<AccountType, AccountTypeDisplay> = {
  cash: {
    icon: '💵',
    label: '現金',
    color: 'text-green-600 dark:text-green-400',
    bg: 'bg-green-50 dark:bg-green-900/20',
  },
  bank: {
    icon: '🏦',
    label: '銀行',
    color: 'text-blue-600 dark:text-blue-400',
    bg: 'bg-blue-50 dark:bg-blue-900/20',
  },
  ewallet: {
    icon: '📱',
    label: '電子錢包',
    color: 'text-purple-600 dark:text-purple-400',
    bg: 'bg-purple-50 dark:bg-purple-900/20',
  },
  credit_card: {
    icon: '💳',
    label: '信用卡',
    color: 'text-orange-600 dark:text-orange-400',
    bg: 'bg-orange-50 dark:bg-orange-900/20',
  },
  loan: {
    icon: '📋',
    label: '貸款',
    color: 'text-red-600 dark:text-red-400',
    bg: 'bg-red-50 dark:bg-red-900/20',
  },
  investment: {
    icon: '📈',
    label: '投資',
    color: 'text-teal-600 dark:text-teal-400',
    bg: 'bg-teal-50 dark:bg-teal-900/20',
  },
  savings: {
    icon: '🐷',
    label: '儲蓄',
    color: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-900/20',
  },
}

export const ACCOUNT_TYPE_OPTIONS: { label: string; value: AccountType; icon: string }[] = (
  Object.entries(ACCOUNT_TYPE_DISPLAY_MAP) as [AccountType, AccountTypeDisplay][]
).map(([value, display]) => ({ label: display.label, value, icon: display.icon }))
