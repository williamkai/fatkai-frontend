import { CART_URGENT_MS, MAX_CART_ITEM_QUANTITY } from '../constants/cart'
import type {
  CartRead,
  CustomerMealSessionRead,
  CustomerMenuEntryRead,
  MyCartsRead,
} from '../types'

export interface CartAdditionBlock {
  blocked: boolean
  reason: string | null
}

export function findSessionCart(carts: MyCartsRead | null, sessionId: number): CartRead | null {
  return carts?.carts.find((cart) => cart.meal_session.id === sessionId) ?? null
}

export function cartItemQuantity(cart: CartRead | null, entryId: number): number {
  return cart?.items.find((item) => item.meal_session_item_id === entryId)?.quantity ?? 0
}

export function maxCartItemQuantity(
  entry: CustomerMenuEntryRead,
  quantity: number,
  carts: MyCartsRead,
): number {
  return Math.max(
    quantity,
    Math.min(
      MAX_CART_ITEM_QUANTITY,
      quantity + entry.available_qty,
      quantity + carts.max_total_quantity - carts.total_quantity,
    ),
  )
}

export function isSessionAccepting(session: CustomerMealSessionRead, now: number): boolean {
  return session.is_accepting_orders && now < Date.parse(session.order_cutoff_at)
}

export function cartAdditionBlock(
  session: CustomerMealSessionRead,
  entry: CustomerMenuEntryRead,
  carts: MyCartsRead,
  now: number,
): CartAdditionBlock {
  const cart = findSessionCart(carts, session.id)
  const quantity = cartItemQuantity(cart, entry.id)
  const selectedItem = cart?.items.find((item) => item.meal_session_item_id === entry.id)
  if (!isSessionAccepting(session, now)) return { blocked: true, reason: '本餐次已停止接單' }
  if (!entry.is_open_for_new || selectedItem?.is_open_for_new === false)
    return { blocked: true, reason: '已停止供應' }
  if (!cart && carts.active_cart_count >= carts.max_active_carts)
    return { blocked: true, reason: null }
  if (entry.available_qty <= 0) return { blocked: true, reason: '可用量已全部選完' }
  if (carts.total_quantity >= carts.max_total_quantity)
    return { blocked: true, reason: `已達所有購物車合計 ${carts.max_total_quantity} 份上限` }
  if (quantity >= MAX_CART_ITEM_QUANTITY)
    return { blocked: true, reason: `已達單一菜色 ${MAX_CART_ITEM_QUANTITY} 份上限` }
  return { blocked: false, reason: null }
}

export function replaceSessionCart(
  carts: MyCartsRead,
  sessionId: number,
  updated: CartRead | null,
): MyCartsRead {
  const index = carts.carts.findIndex((cart) => cart.meal_session.id === sessionId)
  const next = carts.carts.filter((cart) => cart.meal_session.id !== sessionId)
  if (updated) {
    if (index >= 0) next.splice(index, 0, updated)
    else {
      next.push(updated)
      next.sort(
        (a, b) =>
          a.meal_session.service_date.localeCompare(b.meal_session.service_date) ||
          Date.parse(a.meal_session.pickup_start_at) - Date.parse(b.meal_session.pickup_start_at) ||
          a.meal_session.id - b.meal_session.id,
      )
    }
  }
  return {
    ...carts,
    carts: next,
    active_cart_count: next.length,
    total_quantity: next.reduce((total, cart) => total + cart.total_quantity, 0),
  }
}

export function cartRemainingMs(expiresAt: string, now: number): number {
  return Math.max(0, Date.parse(expiresAt) - now)
}

export function formatCartCountdown(expiresAt: string, now: number): string {
  const seconds = Math.ceil(cartRemainingMs(expiresAt, now) / 1000)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export function isCartUrgent(expiresAt: string, now: number): boolean {
  return cartRemainingMs(expiresAt, now) <= CART_URGENT_MS
}
