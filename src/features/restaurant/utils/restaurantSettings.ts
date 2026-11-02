import {
  RESTAURANT_SETTINGS_FIELDS,
  type RestaurantSettingsFieldMeta,
} from '../constants/restaurantSettings'
import type {
  RestaurantSettingsField,
  RestaurantSettingsFormValue,
  RestaurantSettingsRead,
  RestaurantSettingsUpdate,
} from '../types'

export const toRestaurantSettingsForm = (
  settings: RestaurantSettingsRead,
): RestaurantSettingsFormValue => ({
  cart_hold_minutes: settings.cart_hold_minutes,
  payment_grace_minutes: settings.payment_grace_minutes,
  max_active_carts_per_user: settings.max_active_carts_per_user,
  max_cart_quantity_per_user: settings.max_cart_quantity_per_user,
})

/** el-input-number 清空時執行期會給 null，所以參數也接受 null */
export const isValidSettingValue = (
  field: RestaurantSettingsFieldMeta,
  value: number | null | undefined,
): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= field.min && value <= field.max

export const settingRangeError = (field: RestaurantSettingsFieldMeta): string =>
  `請輸入 ${field.min}～${field.max} 的整數`

export const invalidSettingFields = (
  form: RestaurantSettingsFormValue,
): Set<RestaurantSettingsField> =>
  new Set(
    RESTAURANT_SETTINGS_FIELDS.filter((field) => !isValidSettingValue(field, form[field.key])).map(
      (field) => field.key,
    ),
  )

/** 和最後一次讀到的值比較；清空的欄位也算有修改 */
export const isSettingsFormDirty = (
  baseline: RestaurantSettingsRead,
  form: RestaurantSettingsFormValue,
): boolean => RESTAURANT_SETTINGS_FIELDS.some(({ key }) => form[key] !== baseline[key])

/** PATCH 只帶有改過且合法的欄位（契約第 3 節規則 4） */
export function toRestaurantSettingsPatch(
  baseline: RestaurantSettingsRead,
  form: RestaurantSettingsFormValue,
): RestaurantSettingsUpdate {
  const patch: RestaurantSettingsUpdate = {}
  for (const field of RESTAURANT_SETTINGS_FIELDS) {
    const value = form[field.key]
    if (isValidSettingValue(field, value) && value !== baseline[field.key]) patch[field.key] = value
  }
  return patch
}
