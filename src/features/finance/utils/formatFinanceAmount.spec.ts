import { describe, expect, it } from 'vitest'
import {
  FINANCE_AMOUNT_WITH_CENTS,
  formatFinanceAmount,
  formatFinanceCurrency,
} from './formatFinanceAmount'

describe('formatFinanceAmount', () => {
  it.each([
    [1234.56, undefined, '1,235'],
    [-1234.56, undefined, '-1,235'],
    [1234.5, FINANCE_AMOUNT_WITH_CENTS, '1,234.5'],
    [1234, { minimumFractionDigits: 2, maximumFractionDigits: 2 }, '1,234.00'],
  ] as const)('依小數策略格式化 %s', (value, options, expected) => {
    expect(formatFinanceAmount(value, options)).toBe(expected)
  })

  it('美元符號緊接金額，其餘幣別碼保留空格', () => {
    expect(formatFinanceCurrency('$', 1234)).toBe('$1,234')
    expect(formatFinanceCurrency('$', -1234)).toBe('-$1,234')
    expect(formatFinanceCurrency('TWD', 1234)).toBe('TWD 1,234')
  })
})
