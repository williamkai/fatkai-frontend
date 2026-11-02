import type { RestaurantSettingsRead } from '../types'

/** migration 寫入的預設值（fatkai-api#20 第 3 節） */
export const restaurantSettings: RestaurantSettingsRead = {
  cart_hold_minutes: 20,
  payment_grace_minutes: 5,
  max_active_carts_per_user: 3,
  max_cart_quantity_per_user: 10,
  updated_at: '2026-11-02T02:00:00Z',
}
