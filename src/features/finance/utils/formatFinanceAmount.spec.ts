import { describe, expect, it } from 'vitest'
import {
  FINANCE_AMOUNT_WITH_CENTS,
  formatFinanceAmount,
  formatFinanceCurrency,
  subtractFinanceAmounts,
} from './formatFinanceAmount'

describe('formatFinanceAmount', () => {
  it.each([
    [1234.56, undefined, '1,235'],
    [-1234.56, undefined, '-1,235'],
    [1234.5, FINANCE_AMOUNT_WITH_CENTS, '1,234.5'],
    [1234, { minimumFractionDigits: 2, maximumFractionDigits: 2 }, '1,234.00'],
    [0, undefined, '0'],
    [-0, undefined, '0'],
    [0.004, FINANCE_AMOUNT_WITH_CENTS, '0'],
  ] as const)('依小數策略格式化 %s', (value, options, expected) => {
    expect(formatFinanceAmount(value, options)).toBe(expected)
  })

  it('美元符號緊接金額，其餘幣別碼保留空格', () => {
    expect(formatFinanceCurrency('$', 1234)).toBe('$1,234')
    expect(formatFinanceCurrency('$', -1234)).toBe('-$1,234')
    expect(formatFinanceCurrency('TWD', 1234)).toBe('TWD 1,234')
  })

  it('金額為 0 時不出現正負號', () => {
    expect(formatFinanceCurrency('$', 0)).toBe('$0')
    expect(formatFinanceCurrency('TWD', 0)).toBe('TWD 0')
  })
})

describe('subtractFinanceAmounts', () => {
  it('避免浮點誤差（0.1 - 0.2 不應出現殘留小數）', () => {
    expect(subtractFinanceAmounts(0.1, 0.2)).toBe(-0.1)
  })

  it('相減為 0 的邊界情況', () => {
    expect(subtractFinanceAmounts(100, 100)).toBe(0)
  })

  it('可正確處理負數結果', () => {
    expect(subtractFinanceAmounts(50, 80)).toBe(-30)
  })

  it('可正確處理含兩位小數的金額', () => {
    expect(subtractFinanceAmounts(19.99, 5.01)).toBe(14.98)
  })
})
