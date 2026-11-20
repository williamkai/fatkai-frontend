import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearPendingShopCheckout,
  consumePendingShopCheckout,
  hasPendingShopCheckout,
  rememberPendingShopCheckout,
  SHOP_CHECKOUT_PATH,
} from './pendingShopCheckout'

describe('pendingShopCheckout', (): void => {
  beforeEach((): void => {
    sessionStorage.clear()
  })
  afterEach((): void => {
    vi.restoreAllMocks()
    sessionStorage.clear()
  })

  it('僅儲存分頁旗標，消費一次即清除', (): void => {
    expect(SHOP_CHECKOUT_PATH).toBe('/shop/checkout')
    expect(consumePendingShopCheckout()).toBe(false)
    rememberPendingShopCheckout()
    expect(hasPendingShopCheckout()).toBe(true)
    expect(sessionStorage.length).toBe(1)
    expect(sessionStorage.getItem('shop:pending-checkout')).toBe('1')
    expect(consumePendingShopCheckout()).toBe(true)
    expect(consumePendingShopCheckout()).toBe(false)
    expect(sessionStorage.length).toBe(0)
  })

  it('可重複記錄與清除，其他 storage 資料不受影響', (): void => {
    sessionStorage.setItem('unrelated', 'value')
    rememberPendingShopCheckout()
    rememberPendingShopCheckout()
    clearPendingShopCheckout()
    clearPendingShopCheckout()
    expect(hasPendingShopCheckout()).toBe(false)
    expect(sessionStorage.getItem('unrelated')).toBe('value')
    sessionStorage.setItem('shop:pending-checkout', '/external')
    expect(hasPendingShopCheckout()).toBe(false)
  })

  it('sessionStorage 被封鎖時不阻擋登入或結帳，並記錄錯誤', (): void => {
    const warn = vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
    for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation((): never => {
        throw new Error('blocked')
      })
    }
    expect((): void => rememberPendingShopCheckout()).not.toThrow()
    expect(hasPendingShopCheckout()).toBe(false)
    expect(consumePendingShopCheckout()).toBe(false)
    expect((): void => clearPendingShopCheckout()).not.toThrow()
    expect(warn).toHaveBeenCalledTimes(4)
  })
})
