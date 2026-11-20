import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SHOP_CHECKOUT_DRAFT_KEY, useShopCheckoutDraft } from './useShopCheckoutDraft'

beforeEach((): void => {
  sessionStorage.clear()
  vi.restoreAllMocks()
})
describe('結帳門市跳轉草稿', (): void => {
  it('只儲存貨運方式與備註，可還原與清除', (): void => {
    const draft = useShopCheckoutDraft()
    expect(draft.restore()).toBeNull()
    draft.save({
      shippingMethodId: 1,
      buyerNote: '請小心包裝',
      ...{ recipient_name: '不應儲存', recipient_phone: '0912345678' },
    })
    expect(JSON.parse(sessionStorage.getItem(SHOP_CHECKOUT_DRAFT_KEY)!)).toEqual({
      shippingMethodId: 1,
      buyerNote: '請小心包裝',
    })
    expect(draft.restore()).toEqual({ shippingMethodId: 1, buyerNote: '請小心包裝' })
    draft.clear()
    expect(draft.restore()).toBeNull()
  })
  it.each([
    'null',
    '[]',
    '{"shippingMethodId":-1,"buyerNote":"x"}',
    '{"shippingMethodId":1,"buyerNote":2}',
    JSON.stringify({ shippingMethodId: 1, buyerNote: 'x'.repeat(1001) }),
  ])('忽略不合法草稿 %s', (value: string): void => {
    sessionStorage.setItem(SHOP_CHECKOUT_DRAFT_KEY, value)
    expect(useShopCheckoutDraft().restore()).toBeNull()
  })
  it('損壞 JSON 與儲存空間被封鎖不會中斷結帳', (): void => {
    const warn = vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
    sessionStorage.setItem(SHOP_CHECKOUT_DRAFT_KEY, '{')
    const draft = useShopCheckoutDraft()
    expect(draft.restore()).toBeNull()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((): never => {
      throw new Error('blocked')
    })
    expect(draft.save({ shippingMethodId: 1, buyerNote: '' })).toBe(false)
    expect(warn).toHaveBeenCalledTimes(2)
  })
})
