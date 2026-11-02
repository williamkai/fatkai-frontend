import { describe, expect, it } from 'vitest'

import { RESTAURANT_SETTINGS_FIELDS } from '../constants/restaurantSettings'
import { restaurantSettings } from '../test/restaurantSettingsFixtures'
import type { RestaurantSettingsFormValue } from '../types'
import {
  invalidSettingFields,
  isSettingsFormDirty,
  isValidSettingValue,
  settingRangeError,
  toRestaurantSettingsForm,
  toRestaurantSettingsPatch,
} from './restaurantSettings'

const form = (patch: Partial<RestaurantSettingsFormValue> = {}): RestaurantSettingsFormValue => ({
  ...toRestaurantSettingsForm(restaurantSettings),
  ...patch,
})

describe('restaurantSettings utils', () => {
  it('範圍與契約第 3 節一致', () => {
    expect(
      Object.fromEntries(RESTAURANT_SETTINGS_FIELDS.map(({ key, min, max }) => [key, [min, max]])),
    ).toEqual({
      cart_hold_minutes: [5, 60],
      payment_grace_minutes: [1, 15],
      max_active_carts_per_user: [1, 10],
      max_cart_quantity_per_user: [1, 99],
    })
  })

  it('表單只取 4 個設定值，不含 updated_at', () => {
    expect(toRestaurantSettingsForm(restaurantSettings)).toEqual({
      cart_hold_minutes: 20,
      payment_grace_minutes: 5,
      max_active_carts_per_user: 3,
      max_cart_quantity_per_user: 10,
    })
  })

  it('只接受範圍內的整數；清空（null／undefined）與小數都不合法（K3、K4）', () => {
    const hold = RESTAURANT_SETTINGS_FIELDS[0]!
    expect([5, 60].map((value) => isValidSettingValue(hold, value))).toEqual([true, true])
    expect([4, 61, 20.5, null, undefined].map((value) => isValidSettingValue(hold, value))).toEqual(
      [false, false, false, false, false],
    )
    expect(settingRangeError(hold)).toBe('請輸入 5～60 的整數')
    expect([...invalidSettingFields(form({ max_cart_quantity_per_user: undefined }))]).toEqual([
      'max_cart_quantity_per_user',
    ])
    expect(invalidSettingFields(form()).size).toBe(0)
  })

  it('改回原值不算修改；清空算修改（K5）', () => {
    expect(isSettingsFormDirty(restaurantSettings, form())).toBe(false)
    expect(isSettingsFormDirty(restaurantSettings, form({ cart_hold_minutes: 20 }))).toBe(false)
    expect(isSettingsFormDirty(restaurantSettings, form({ cart_hold_minutes: 30 }))).toBe(true)
    expect(isSettingsFormDirty(restaurantSettings, form({ cart_hold_minutes: undefined }))).toBe(
      true,
    )
  })

  it('PATCH 只帶改過且合法的欄位（K2、K7）', () => {
    expect(toRestaurantSettingsPatch(restaurantSettings, form())).toEqual({})
    expect(
      toRestaurantSettingsPatch(
        restaurantSettings,
        form({ cart_hold_minutes: 30, max_active_carts_per_user: 3, payment_grace_minutes: 99 }),
      ),
    ).toEqual({ cart_hold_minutes: 30 })
  })
})
