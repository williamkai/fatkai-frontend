import { describe, expect, it } from 'vitest'
import { formatAmount } from './format'

describe('formatAmount', () => {
  it.each([
    [300, '300'],
    [7.5, '7.5'],
    [1.25, '1.3'],
    [0.1 + 0.2, '0.3'],
    [0, '0'],
  ])('%s → %s', (value, expected) => {
    expect(formatAmount(value)).toBe(expected)
  })
})
