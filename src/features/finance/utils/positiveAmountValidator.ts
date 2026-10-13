import type { FormItemRule } from 'element-plus'

/** 金額上限（含）；對應後端 app/features/finance/constants.py 的 FINANCE_AMOUNT_MAX */
export const FINANCE_AMOUNT_MAX = 999999999999.99

/** 金額字串格式：純十進位、最多 2 位小數；不接受千分位、科學記號、十六進位 */
const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/
const SIGNED_AMOUNT_PATTERN = /^-?\d+(\.\d{1,2})?$/

/**
 * 嚴格解析金額輸入；格式不合或絕對值超過 FINANCE_AMOUNT_MAX（NaN、Infinity、1e3、0x10、1,000、超過 2 位小數）回傳 null。
 * Local-Only 路徑在 Number() 入庫前必須經過此函式，對齊後端 FinanceAmount 的 2 位小數規則。
 */
export function parseFinanceAmount(
  value: string | number | null | undefined,
  options: { allowNegative?: boolean } = {},
): number | null {
  if (value === null || value === undefined) return null
  const text = String(value).trim()
  const pattern = options.allowNegative ? SIGNED_AMOUNT_PATTERN : AMOUNT_PATTERN
  if (!pattern.test(text)) return null
  const num = Number(text)
  return Number.isFinite(num) && Math.abs(num) <= FINANCE_AMOUNT_MAX ? num : null
}

/** 建立「金額須大於 0」的表單驗證器；allowEmpty 用於選填金額欄位（空字串視為合法） */
export function createPositiveAmountValidator(
  message: string,
  options: { allowEmpty?: boolean } = {},
): NonNullable<FormItemRule['validator']> {
  const { allowEmpty = false } = options

  return (_rule: unknown, value: string, callback: (e?: Error) => void) => {
    if (allowEmpty && (value === '' || value === undefined)) {
      callback()
      return
    }
    const num = parseFinanceAmount(value)
    if (num === null || num <= 0) callback(new Error(message))
    else callback()
  }
}

/** 建立「金額格式」驗證器（可為 0）；選填欄位的空值／null 視為合法 */
export function createAmountFormatValidator(
  message: string,
  options: { allowEmpty?: boolean; allowNegative?: boolean } = {},
): NonNullable<FormItemRule['validator']> {
  const { allowEmpty = false, allowNegative = false } = options

  return (_rule: unknown, value: string | null | undefined, callback: (e?: Error) => void) => {
    if (allowEmpty && (value === '' || value === undefined || value === null)) {
      callback()
      return
    }
    if (parseFinanceAmount(value, { allowNegative }) === null) callback(new Error(message))
    else callback()
  }
}
