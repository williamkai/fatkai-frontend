import type { RestaurantSettingsField } from '../types'

/**
 * 餐廳設定的可調範圍：對齊 fatkai-api#20 第 6 節契約。
 * 範圍只在 API 檢查、產生的型別不帶，所以前端放一份；後端調整範圍時會發「契約變更」。
 */
export interface RestaurantSettingsFieldMeta {
  key: RestaurantSettingsField
  label: string
  unit: string
  min: number
  max: number
  hint: string
}

export interface RestaurantSettingsFieldGroup {
  title: string
  fields: readonly RestaurantSettingsFieldMeta[]
}

export const RESTAURANT_SETTINGS_GROUPS: readonly RestaurantSettingsFieldGroup[] = [
  {
    title: '購物車與付款',
    fields: [
      {
        key: 'cart_hold_minutes',
        label: '購物車保留時長',
        unit: '分鐘',
        min: 5,
        max: 60,
        hint: '第一份餐點加入起算，整台購物車共用。',
      },
      {
        key: 'payment_grace_minutes',
        label: '付款緩衝',
        unit: '分鐘',
        min: 1,
        max: 15,
        hint: '按「去付款」後延長的保留時間。',
      },
    ],
  },
  {
    title: '每人上限',
    fields: [
      {
        key: 'max_active_carts_per_user',
        label: '同時有效的購物車',
        unit: '台',
        min: 1,
        max: 10,
        hint: '每人同時保留中的購物車數。',
      },
      {
        key: 'max_cart_quantity_per_user',
        label: '購物車份數合計',
        unit: '份',
        min: 1,
        max: 99,
        hint: '每人所有保留中的購物車加起來的份數。',
      },
    ],
  },
]

export const RESTAURANT_SETTINGS_FIELDS: readonly RestaurantSettingsFieldMeta[] =
  RESTAURANT_SETTINGS_GROUPS.flatMap((group) => group.fields)
