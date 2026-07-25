/** Finance 金額顯示格式（locale／小數策略集中於此） */

export interface FormatFinanceAmountOptions {
  /** 最少小數位數，預設 0 */
  minimumFractionDigits?: number
  /** 最多小數位數，預設 0（整數顯示） */
  maximumFractionDigits?: number
}

const DEFAULT_OPTIONS: Required<FormatFinanceAmountOptions> = {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
}

/** 帳戶餘額等可含小數的顯示（最多兩位） */
export const FINANCE_AMOUNT_WITH_CENTS: FormatFinanceAmountOptions = {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
}

/** 僅數字千分位（不含幣別） */
export function formatFinanceAmount(value: number, options?: FormatFinanceAmountOptions): string {
  return Number(value).toLocaleString('zh-TW', {
    minimumFractionDigits: options?.minimumFractionDigits ?? DEFAULT_OPTIONS.minimumFractionDigits,
    maximumFractionDigits: options?.maximumFractionDigits ?? DEFAULT_OPTIONS.maximumFractionDigits,
  })
}

/**
 * 幣別前綴 + 金額。
 * `$` 緊接數字（`$1,234`）；其餘幣別碼加空白（`TWD 1,234`）。
 */
export function formatFinanceCurrency(
  currency: string,
  value: number,
  options?: FormatFinanceAmountOptions,
): string {
  const amount = formatFinanceAmount(value, options)
  if (currency !== '$') return `${currency} ${amount}`
  return amount.startsWith('-') ? `-$${amount.slice(1)}` : `$${amount}`
}
