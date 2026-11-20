import type { ShopCheckoutDraft } from '../types'

export const SHOP_CHECKOUT_DRAFT_KEY = 'shop-checkout-draft:v1'

export interface UseShopCheckoutDraftReturn {
  restore: () => ShopCheckoutDraft | null
  save: (draft: ShopCheckoutDraft) => boolean
  clear: () => void
}

export function useShopCheckoutDraft(): UseShopCheckoutDraftReturn {
  const restore = (): ShopCheckoutDraft | null => {
    try {
      const data: unknown = JSON.parse(sessionStorage.getItem(SHOP_CHECKOUT_DRAFT_KEY) ?? 'null')
      if (typeof data !== 'object' || data === null) return null
      const { shippingMethodId, buyerNote } = data as Record<string, unknown>
      if (
        !(
          shippingMethodId === null ||
          (typeof shippingMethodId === 'number' &&
            Number.isSafeInteger(shippingMethodId) &&
            shippingMethodId > 0)
        ) ||
        typeof buyerNote !== 'string' ||
        buyerNote.length > 1000
      )
        return null
      return { shippingMethodId, buyerNote }
    } catch (error: unknown) {
      console.warn('無法還原結帳草稿', error)
      return null
    }
  }
  const save = ({ shippingMethodId, buyerNote }: ShopCheckoutDraft): boolean => {
    try {
      sessionStorage.setItem(
        SHOP_CHECKOUT_DRAFT_KEY,
        JSON.stringify({ shippingMethodId, buyerNote }),
      )
      return true
    } catch (error: unknown) {
      console.warn('無法儲存結帳草稿', error)
      return false
    }
  }
  const clear = (): void => {
    try {
      sessionStorage.removeItem(SHOP_CHECKOUT_DRAFT_KEY)
    } catch (error: unknown) {
      console.warn('無法清除結帳草稿', error)
    }
  }
  return { restore, save, clear }
}
