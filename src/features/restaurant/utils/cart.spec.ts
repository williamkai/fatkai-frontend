import { describe, expect, it } from 'vitest'
import { CART_URGENT_MS, MAX_CART_ITEM_QUANTITY } from '../constants/cart'
import {
  cart,
  dinnerCart,
  emptyCarts,
  oneCart,
  stoppedCartItem,
  twoCarts,
  urgentCart,
} from '../test/cartFixtures'
import { customerEntry, customerEntryStopped, customerSession } from '../test/customerMenuFixtures'
import {
  cartAdditionBlock,
  cartItemQuantity,
  cartRemainingMs,
  findSessionCart,
  formatCartCountdown,
  isCartUrgent,
  isSessionAccepting,
  maxCartItemQuantity,
  replaceSessionCart,
} from './cart'

const now = Date.parse('2026-11-04T02:00:00Z')
describe('購物車計算', () => {
  it('依餐次及備料量 id 查詢（M2、M16）', () => {
    expect(findSessionCart(twoCarts, 18)).toEqual(cart)
    expect(findSessionCart(null, 18)).toBeNull()
    expect(findSessionCart(oneCart, 999)).toBeNull()
    expect(cartItemQuantity(cart, customerEntry.id)).toBe(2)
    expect(cartItemQuantity(cart, 999)).toBe(0)
    expect(cartItemQuantity(null, customerEntry.id)).toBe(0)
    expect(stoppedCartItem.is_open_for_new).toBe(false)
  })
  it('上限取可用量、總份數與 99 中最小值；上限調低後仍可減少（M6、M8）', () => {
    expect(MAX_CART_ITEM_QUANTITY).toBe(99)
    expect(maxCartItemQuantity({ ...customerEntry, available_qty: 1 }, 2, oneCart)).toBe(3)
    expect(maxCartItemQuantity(customerEntry, 2, { ...oneCart, total_quantity: 9 })).toBe(3)
    expect(
      maxCartItemQuantity({ ...customerEntry, available_qty: 100 }, 98, {
        ...oneCart,
        max_total_quantity: 200,
      }),
    ).toBe(99)
    expect(maxCartItemQuantity(customerEntry, 2, { ...oneCart, total_quantity: 20 })).toBe(2)
  })
  it('停用原因依餐次、停供、台數、可用量、總份數依序判斷（M6、M8–M12）', () => {
    const full = { ...emptyCarts, active_cart_count: 3, total_quantity: 10 }
    const entry = { ...customerEntryStopped, available_qty: 0 }
    expect(
      cartAdditionBlock({ ...customerSession, is_accepting_orders: false }, entry, full, now)
        .reason,
    ).toBe('本餐次已停止接單')
    expect(cartAdditionBlock(customerSession, entry, full, now).reason).toBe('已停止供應')
    const stoppedCart = {
      ...oneCart,
      carts: [{ ...cart, items: [{ ...cart.items[0]!, is_open_for_new: false }] }],
    }
    expect(cartAdditionBlock(customerSession, customerEntry, stoppedCart, now).reason).toBe(
      '已停止供應',
    )
    expect(
      cartAdditionBlock(customerSession, { ...customerEntry, available_qty: 0 }, full, now),
    ).toEqual({ blocked: true, reason: null })
    expect(
      cartAdditionBlock(
        customerSession,
        { ...customerEntry, available_qty: 0 },
        { ...oneCart, total_quantity: 10 },
        now,
      ).reason,
    ).toBe('可用量已全部選完')
    expect(
      cartAdditionBlock(customerSession, customerEntry, { ...oneCart, total_quantity: 10 }, now)
        .reason,
    ).toBe('已達所有購物車合計 10 份上限')
    expect(cartAdditionBlock(customerSession, customerEntry, oneCart, now).blocked).toBe(false)
    const many = {
      ...oneCart,
      max_total_quantity: 200,
      carts: [{ ...cart, items: [{ ...cart.items[0]!, quantity: 99 }] }],
    }
    expect(cartAdditionBlock(customerSession, customerEntry, many, now).blocked).toBe(true)
    expect(isSessionAccepting(customerSession, Date.parse(customerSession.order_cutoff_at))).toBe(
      false,
    )
  })
  it('替換、新增或移除購物車時重新計算總量並保留排序與上限（M2、M5）', () => {
    expect(replaceSessionCart(oneCart, 18, null)).toEqual(emptyCarts)
    expect(replaceSessionCart(oneCart, 18, { ...cart, total_quantity: 4 }).total_quantity).toBe(4)
    expect(
      replaceSessionCart(
        { ...emptyCarts, carts: [dinnerCart], active_cart_count: 1, total_quantity: 2 },
        18,
        cart,
      ),
    ).toEqual(twoCarts)
  })
  it('倒數進位到秒、到期歸零，三分鐘含邊界變紅（M13）', () => {
    expect(CART_URGENT_MS).toBe(180000)
    expect(formatCartCountdown(urgentCart.expires_at, now)).toBe('02:00')
    expect(formatCartCountdown(urgentCart.expires_at, now + 1)).toBe('02:00')
    expect(cartRemainingMs(urgentCart.expires_at, now + 200000)).toBe(0)
    expect(isCartUrgent(urgentCart.expires_at, now)).toBe(true)
    expect(isCartUrgent(cart.expires_at, now)).toBe(false)
  })
})
