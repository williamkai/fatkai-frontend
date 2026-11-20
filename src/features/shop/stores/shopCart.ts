import { defineStore } from 'pinia'
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { ShopCartItem } from '../types'

export const SHOP_CART_STORAGE_KEY = 'shop-cart:v1'

interface ShopCartState {
  items: Ref<ShopCartItem[]>
  totalQuantity: ComputedRef<number>
  addRevision: Ref<number>
  add: (variantId: number, quantity: number) => boolean
  setQuantity: (variantId: number, quantity: number | undefined) => void
  remove: (variantId: number) => void
  clear: () => void
}

function readItems(): ShopCartItem[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SHOP_CART_STORAGE_KEY) ?? '[]')
    if (!Array.isArray(saved)) return []
    const quantities = new Map<number, number>()
    for (const item of saved as unknown[]) {
      if (typeof item !== 'object' || item === null) continue
      const { variantId, quantity } = item as Record<string, unknown>
      if (
        typeof variantId !== 'number' ||
        !Number.isSafeInteger(variantId) ||
        variantId < 1 ||
        typeof quantity !== 'number' ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 99
      )
        continue
      quantities.set(variantId, Math.min(99, (quantities.get(variantId) ?? 0) + quantity))
    }
    return Array.from(
      quantities,
      ([variantId, quantity]): ShopCartItem => ({ variantId, quantity }),
    )
  } catch (error: unknown) {
    console.warn('無法讀取購物車，改用本次瀏覽的購物車', error)
    return []
  }
}

export const useShopCartStore = defineStore('shopCart', (): ShopCartState => {
  const items = ref<ShopCartItem[]>(readItems())
  const addRevision = ref(0)
  const totalQuantity = computed<number>(() =>
    items.value.reduce((total: number, item: ShopCartItem): number => total + item.quantity, 0),
  )

  const add = (variantId: number, quantity: number): boolean => {
    if (!Number.isSafeInteger(variantId) || variantId < 1 || !Number.isFinite(quantity))
      return false
    const amount = Math.max(1, Math.min(99, Math.trunc(quantity)))
    const existing = items.value.find((item: ShopCartItem): boolean => item.variantId === variantId)
    if (existing) existing.quantity = Math.min(99, existing.quantity + amount)
    else items.value.push({ variantId, quantity: amount })
    addRevision.value += 1
    return true
  }

  const setQuantity = (variantId: number, quantity: number | undefined): void => {
    if (quantity === undefined || !Number.isFinite(quantity)) return
    const existing = items.value.find((item: ShopCartItem): boolean => item.variantId === variantId)
    if (existing) existing.quantity = Math.max(1, Math.min(99, Math.trunc(quantity)))
  }
  const remove = (variantId: number): void => {
    items.value = items.value.filter((item: ShopCartItem): boolean => item.variantId !== variantId)
  }
  const clear = (): void => {
    items.value = []
  }

  watch(
    items,
    (): void => {
      try {
        localStorage.setItem(
          SHOP_CART_STORAGE_KEY,
          JSON.stringify(
            items.value.map(
              ({ variantId, quantity }: ShopCartItem): ShopCartItem => ({ variantId, quantity }),
            ),
          ),
        )
      } catch (error: unknown) {
        console.warn('無法儲存購物車，本次瀏覽仍可繼續使用', error)
      }
    },
    { deep: true, flush: 'sync' },
  )

  return { items, totalQuantity, addRevision, add, setQuantity, remove, clear }
})
