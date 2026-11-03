import type { CartItemRead, CartRead, MyCartsRead } from '../types'
import {
  customerDinner,
  customerEntry,
  customerEntryStopped,
  customerSession,
} from './customerMenuFixtures'

export const cartItem: CartItemRead = {
  meal_session_item_id: customerEntry.id,
  menu_item_id: customerEntry.menu_item_id,
  name: customerEntry.name,
  image_url: customerEntry.image_url,
  price: customerEntry.price,
  quantity: 2,
  subtotal: 240,
  calories: customerEntry.calories,
  protein: customerEntry.protein,
  fat: customerEntry.fat,
  carbohydrates: customerEntry.carbohydrates,
  sodium: customerEntry.sodium,
  is_open_for_new: true,
}
export const stoppedCartItem: CartItemRead = {
  ...cartItem,
  meal_session_item_id: customerEntryStopped.id,
  menu_item_id: customerEntryStopped.menu_item_id,
  name: customerEntryStopped.name,
  is_open_for_new: false,
  quantity: 1,
  subtotal: 120,
}
export const cart: CartRead = {
  id: 101,
  meal_session: customerSession,
  expires_at: '2026-11-04T02:20:00Z',
  items: [cartItem],
  total_quantity: 2,
  total_amount: 240,
  nutrition_total: { calories: 901, protein: 60.5, fat: 31, carbohydrates: 80.24, sodium: 1000 },
}
export const dinnerCart: CartRead = { ...cart, id: 102, meal_session: customerDinner }
export const urgentCart: CartRead = { ...cart, expires_at: '2026-11-04T02:02:00Z' }
export const emptyCarts: MyCartsRead = {
  carts: [],
  active_cart_count: 0,
  max_active_carts: 3,
  total_quantity: 0,
  max_total_quantity: 10,
}
export const oneCart: MyCartsRead = {
  ...emptyCarts,
  carts: [cart],
  active_cart_count: 1,
  total_quantity: 2,
}
export const twoCarts: MyCartsRead = {
  ...emptyCarts,
  carts: [cart, dinnerCart],
  active_cart_count: 2,
  total_quantity: 4,
}
