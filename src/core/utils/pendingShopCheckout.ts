export const SHOP_CHECKOUT_PATH = '/shop/checkout'
const STORAGE_KEY = 'shop:pending-checkout'

/** Only a tab-scoped flag; cart contents and personal data stay out of this helper. */
export function rememberPendingShopCheckout(): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, '1')
  } catch (error: unknown) {
    console.warn('[pendingShopCheckout] 無法暫存結帳導向', error)
  }
}

export function hasPendingShopCheckout(): boolean {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) === '1'
  } catch (error: unknown) {
    console.warn('[pendingShopCheckout] 無法讀取結帳導向', error)
    return false
  }
}

export function clearPendingShopCheckout(): void {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY)
  } catch (error: unknown) {
    console.warn('[pendingShopCheckout] 無法清除結帳導向', error)
  }
}

export function consumePendingShopCheckout(): boolean {
  const pending = hasPendingShopCheckout()
  if (pending) clearPendingShopCheckout()
  return pending
}
