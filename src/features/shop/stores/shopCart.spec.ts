import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SHOP_CART_STORAGE_KEY, useShopCartStore } from './shopCart'

let pinia: Pinia
beforeEach((): void => {
  localStorage.clear()
  pinia = createPinia()
  setActivePinia(pinia)
})
afterEach((): void => {
  disposePinia(pinia)
  vi.restoreAllMocks()
})

describe('Shop 瀏覽器購物車', (): void => {
  it('同規格累加且上限 99，數量更新、移除、清空及總件數一致', (): void => {
    const cart = useShopCartStore()
    expect(cart.add(10, 2)).toBe(true)
    cart.add(10, 98)
    cart.add(11, 3)
    expect(cart.items).toEqual([
      { variantId: 10, quantity: 99 },
      { variantId: 11, quantity: 3 },
    ])
    expect(cart.totalQuantity).toBe(102)
    cart.setQuantity(10, 0)
    cart.setQuantity(11, 100)
    expect(cart.totalQuantity).toBe(100)
    cart.setQuantity(10, undefined)
    cart.setQuantity(10, NaN)
    cart.setQuantity(11, 2.9)
    expect(cart.items[0]?.quantity).toBe(1)
    expect(cart.items[1]?.quantity).toBe(2)
    cart.remove(10)
    expect(cart.totalQuantity).toBe(2)
    cart.clear()
    expect(cart.items).toEqual([])
    expect(localStorage.getItem(SHOP_CART_STORAGE_KEY)).toBe('[]')
  })

  it('只持久化 ID 與數量，新的 Pinia 實例還原同一個瀏覽器購物車', (): void => {
    const cart = useShopCartStore()
    cart.add(10, 3)
    expect(JSON.parse(localStorage.getItem(SHOP_CART_STORAGE_KEY)!)).toEqual([
      { variantId: 10, quantity: 3 },
    ])
    disposePinia(pinia)
    pinia = createPinia()
    setActivePinia(pinia)
    expect(useShopCartStore().items).toEqual([{ variantId: 10, quantity: 3 }])
    expect(useShopCartStore().addRevision).toBe(0)
  })

  it('載入時丟棄無效列、剝除額外欄位並合併重複規格', (): void => {
    localStorage.setItem(
      SHOP_CART_STORAGE_KEY,
      JSON.stringify([
        { variantId: 10, quantity: 80, name: '舊名稱', price: 1 },
        { variantId: 10, quantity: 30 },
        null,
        'bad',
        {},
        { variantId: 0, quantity: 1 },
        { variantId: 1.5, quantity: 1 },
        { variantId: '11', quantity: 1 },
        { variantId: 12, quantity: '1' },
        { variantId: 13, quantity: 100 },
        { variantId: 14, quantity: 0 },
        { variantId: 15, quantity: 1.5 },
        { variantId: 9007199254740992, quantity: 1 },
      ]),
    )
    expect(useShopCartStore().items).toEqual([{ variantId: 10, quantity: 99 }])
  })

  it.each(['null', '{}', '"bad"', '{invalid'])(
    '損壞或非陣列資料 %s 不阻擋渲染',
    (saved: string): void => {
      const warn = vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
      localStorage.setItem(SHOP_CART_STORAGE_KEY, saved)
      expect(useShopCartStore().items).toEqual([])
      if (saved === '{invalid') expect(warn).toHaveBeenCalledOnce()
    },
  )

  it('localStorage 讀寫被拒仍可操作記憶體購物車，且記錄原因', (): void => {
    const warn = vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((): never => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((): never => {
      throw new Error('quota')
    })
    const cart = useShopCartStore()
    cart.add(10, 1)
    expect(cart.totalQuantity).toBe(1)
    expect(warn).toHaveBeenCalledTimes(2)
  })

  it('拒絕無效 ID 與非有限數量；合法操作不產生無效列', (): void => {
    const cart = useShopCartStore()
    for (const id of [0, -1, 1.5, NaN, Infinity, 9007199254740992])
      expect(cart.add(id, 1)).toBe(false)
    expect(cart.add(10, NaN)).toBe(false)
    expect(cart.items).toEqual([])
    cart.add(10, 0)
    expect(cart.items).toEqual([{ variantId: 10, quantity: 1 }])
  })
})
