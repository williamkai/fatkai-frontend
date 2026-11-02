import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { restaurantSettings } from '../test/restaurantSettingsFixtures'
import type { RestaurantSettingsRead } from '../types'
import {
  useAdminRestaurantSettings,
  type UseAdminRestaurantSettingsReturn,
} from './useAdminRestaurantSettings'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  update: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}))
vi.mock('../api', () => ({ adminRestaurantSettingsAPI: mocks }))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, error: mocks.error },
}))

let wrapper: VueWrapper | undefined
async function setup(): Promise<UseAdminRestaurantSettingsReturn> {
  let api: UseAdminRestaurantSettingsReturn | undefined
  wrapper = mount(
    defineComponent({
      setup() {
        api = useAdminRestaurantSettings()
        return () => h('div')
      },
    }),
  )
  await flushPromises()
  if (!api) throw new Error('composable not initialised')
  return api
}
const saved = (patch: Partial<RestaurantSettingsRead>): RestaurantSettingsRead => ({
  ...restaurantSettings,
  ...patch,
  updated_at: '2026-11-02T03:00:00Z',
})
const validationError = (handled: boolean): AppError =>
  new AppError({ status: 422, code: 'VALIDATION_ERROR', message: '資料格式錯誤', handled })

enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.resetAllMocks()
  mocks.get.mockResolvedValue({ result: true, data: { ...restaurantSettings } })
})
afterEach(() => vi.restoreAllMocks())

describe('useAdminRestaurantSettings', () => {
  it('掛載時讀取設定；沒有修改時不能儲存（K1、K5）', async () => {
    const api = await setup()
    expect(mocks.get).toHaveBeenCalledTimes(1)
    expect(api.settings.value).toEqual(restaurantSettings)
    expect(api.form.value).toEqual({
      cart_hold_minutes: 20,
      payment_grace_minutes: 5,
      max_active_carts_per_user: 3,
      max_cart_quantity_per_user: 10,
    })
    expect(api.isDirty.value).toBe(false)
    expect(api.canSave.value).toBe(false)
    expect(await api.save()).toBe(false)
    api.form.value.cart_hold_minutes = 30
    api.form.value.cart_hold_minutes = 20
    expect(api.canSave.value).toBe(false)
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('只送改過的欄位；成功後用回傳值更新表單與最後更新時間（K2、K7）', async () => {
    const api = await setup()
    api.form.value.cart_hold_minutes = 30
    expect(api.canSave.value).toBe(true)
    const fresh = saved({ cart_hold_minutes: 30, payment_grace_minutes: 10 })
    mocks.update.mockResolvedValueOnce({ result: true, data: fresh })
    expect(await api.save()).toBe(true)
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ cart_hold_minutes: 30 })
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith('餐廳設定已更新')
    expect(api.settings.value).toEqual(fresh)
    expect(api.form.value.payment_grace_minutes).toBe(10)
    expect(api.isDirty.value).toBe(false)
  })

  it('清空欄位時標示錯誤且不能儲存（K4）', async () => {
    const api = await setup()
    api.form.value.max_active_carts_per_user = undefined
    expect([...api.invalidFields.value]).toEqual(['max_active_carts_per_user'])
    expect(api.isDirty.value).toBe(true)
    expect(api.canSave.value).toBe(false)
    expect(await api.save()).toBe(false)
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('還原回到最後一次讀到的值（K6）', async () => {
    const api = await setup()
    api.form.value.cart_hold_minutes = 45
    api.form.value.max_cart_quantity_per_user = undefined
    api.reset()
    expect(api.form.value).toEqual({
      cart_hold_minutes: 20,
      payment_grace_minutes: 5,
      max_active_carts_per_user: 3,
      max_cart_quantity_per_user: 10,
    })
    expect(api.isDirty.value).toBe(false)
  })

  it('422 已由全域顯示時不重複提示，表單保留輸入（K8）', async () => {
    const api = await setup()
    api.form.value.cart_hold_minutes = 30
    mocks.update.mockRejectedValueOnce(validationError(true))
    expect(await api.save()).toBe(false)
    expect(mocks.error).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(api.form.value.cart_hold_minutes).toBe(30)
    expect(api.settings.value).toEqual(restaurantSettings)
    expect(api.canSave.value).toBe(true)
  })

  it('全域沒顯示過的錯誤只補一則提示', async () => {
    const api = await setup()
    api.form.value.cart_hold_minutes = 30
    mocks.update.mockRejectedValueOnce(validationError(false))
    expect(await api.save()).toBe(false)
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('資料格式錯誤')
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.update.mockRejectedValueOnce(new Error('boom'))
    expect(await api.save()).toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('儲存餐廳設定失敗')
    expect(consoleError).toHaveBeenCalledTimes(1)
    mocks.update.mockResolvedValueOnce({ result: false, message: '後端拒絕', data: null })
    expect(await api.save()).toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('後端拒絕')
    expect(mocks.error).toHaveBeenCalledTimes(3)
    expect(api.form.value.cart_hold_minutes).toBe(30)
  })

  it('讀取失敗時不顯示預設值，重試成功後正常顯示（K9）', async () => {
    mocks.get.mockRejectedValueOnce(
      new AppError({ status: 500, code: 'UNKNOWN', message: '暫時無法讀取', handled: true }),
    )
    const api = await setup()
    expect(api.loadError.value).toBe(true)
    expect(api.settings.value).toBeNull()
    expect(api.canSave.value).toBe(false)
    expect(mocks.error).not.toHaveBeenCalled()
    await api.fetchData()
    expect(api.loadError.value).toBe(false)
    expect(api.settings.value).toEqual(restaurantSettings)
  })

  it('讀取回應 result 為 false 時顯示訊息並標示讀取失敗', async () => {
    mocks.get.mockResolvedValueOnce({ result: false, message: '', data: null })
    const api = await setup()
    expect(api.loadError.value).toBe(true)
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('讀取餐廳設定失敗')
  })

  it('儲存中不重複送出，也不能還原（K10）', async () => {
    const api = await setup()
    api.form.value.cart_hold_minutes = 30
    let finish: (value: unknown) => void = () => {}
    mocks.update.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    const pending = api.save()
    expect(api.isSaving.value).toBe(true)
    expect(api.canSave.value).toBe(false)
    expect(await api.save()).toBe(false)
    api.reset()
    expect(api.form.value.cart_hold_minutes).toBe(30)
    finish({ result: true, data: saved({ cart_hold_minutes: 30 }) })
    expect(await pending).toBe(true)
    expect(mocks.update).toHaveBeenCalledTimes(1)
    expect(api.isSaving.value).toBe(false)
  })

  it('離開頁面後才回來的結果不更新畫面也不提示', async () => {
    const api = await setup()
    api.form.value.cart_hold_minutes = 30
    let finish: (value: unknown) => void = () => {}
    mocks.update.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    const pending = api.save()
    wrapper?.unmount()
    finish({ result: true, data: saved({ cart_hold_minutes: 30 }) })
    expect(await pending).toBe(false)
    expect(mocks.success).not.toHaveBeenCalled()
    expect(api.settings.value).toEqual(restaurantSettings)
  })
})
