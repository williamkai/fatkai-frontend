import { describe, expect, it } from 'vitest'
import { formatShopPrice } from './formatShopPrice'

describe('formatShopPrice', (): void => {
  it('使用新台幣整數元與千分位', (): void => {
    expect(formatShopPrice(0)).toBe('NT$ 0')
    expect(formatShopPrice(1390)).toBe('NT$ 1,390')
    expect(formatShopPrice(125000)).toBe('NT$ 125,000')
  })
})
