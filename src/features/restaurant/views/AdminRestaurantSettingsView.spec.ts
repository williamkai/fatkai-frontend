import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { restaurantSettings } from '../test/restaurantSettingsFixtures'
import AdminRestaurantSettingsView from './AdminRestaurantSettingsView.vue'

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

function mountView(): VueWrapper {
  return mount(AdminRestaurantSettingsView, {
    global: {
      stubs: {
        BasePageHeader: true,
        BaseLoading: true,
        BaseLoadError: true,
        ElForm: {
          props: ['disabled'],
          template: '<form :data-disabled="String(Boolean(disabled))"><slot /></form>',
        },
        ElAlert: { props: ['title'], template: '<p role="note">{{ title }}</p>' },
        ElFormItem: {
          props: ['label'],
          template: '<div :data-field="label"><label>{{ label }}</label><slot /></div>',
        },
        ElInputNumber: {
          name: 'ElInputNumber',
          props: ['modelValue', 'min', 'max', 'step', 'precision'],
          emits: ['update:modelValue'],
          template:
            '<input type="number" :value="modelValue ?? \'\'" @input="$emit(\'update:modelValue\', $event.target.value === \'\' ? null : Number($event.target.value))" />',
        },
        ElButton: {
          props: ['disabled', 'type'],
          template: '<button type="button" :disabled="disabled"><slot /></button>',
        },
      },
    },
  })
}
const button = (wrapper: VueWrapper, text: string) =>
  wrapper.findAll('button').find((item) => item.text() === text)!
const input = (wrapper: VueWrapper, label: string) => wrapper.get(`[data-field="${label}"] input`)

enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.resetAllMocks()
  mocks.get.mockResolvedValue({ result: true, data: { ...restaurantSettings } })
})

describe('AdminRestaurantSettingsView', () => {
  it('顯示 4 個值、單位、可調範圍與台北時間的最後更新；沒有修改時不能儲存（K1）', async () => {
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.text()).toContain('購物車與付款')
    expect(wrapper.text()).toContain('每人上限')
    expect(wrapper.get('[role="note"]').text()).toContain('修改只影響之後建立的購物車')
    expect(
      wrapper.findAllComponents({ name: 'ElInputNumber' }).map((item) => item.props()),
    ).toEqual([
      { modelValue: 20, min: 5, max: 60, step: 1, precision: 0 },
      { modelValue: 5, min: 1, max: 15, step: 1, precision: 0 },
      { modelValue: 3, min: 1, max: 10, step: 1, precision: 0 },
      { modelValue: 10, min: 1, max: 99, step: 1, precision: 0 },
    ])
    expect(wrapper.get('[data-field="購物車保留時長"]').text()).toContain(
      '分鐘第一份餐點加入起算，整台購物車共用。可設 5～60 分鐘。',
    )
    expect(wrapper.get('[data-field="購物車份數合計"]').text()).toContain('可設 1～99 份。')
    expect(wrapper.text()).toContain('最後更新：2026-11-02 10:00')
    expect(button(wrapper, '儲存').attributes('disabled')).toBeDefined()
    expect(button(wrapper, '還原').attributes('disabled')).toBeDefined()
  })

  it('改保留時長後儲存：只送改過的欄位，一則成功提示，最後更新變新（K2）', async () => {
    const wrapper = mountView()
    await flushPromises()
    await input(wrapper, '購物車保留時長').setValue(30)
    expect(button(wrapper, '儲存').attributes('disabled')).toBeUndefined()
    mocks.update.mockResolvedValueOnce({
      result: true,
      data: { ...restaurantSettings, cart_hold_minutes: 30, updated_at: '2026-11-02T03:05:00Z' },
    })
    await button(wrapper, '儲存').trigger('click')
    await flushPromises()
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ cart_hold_minutes: 30 })
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith('餐廳設定已更新')
    expect(wrapper.text()).toContain('最後更新：2026-11-02 11:05')
    expect(button(wrapper, '儲存').attributes('disabled')).toBeDefined()
  })

  it('清空欄位時顯示範圍錯誤，不能儲存；還原回到讀到的值（K4、K6）', async () => {
    const wrapper = mountView()
    await flushPromises()
    await input(wrapper, '購物車份數合計').setValue('')
    expect(wrapper.get('[data-field="購物車份數合計"] [role="alert"]').text()).toBe(
      '請輸入 1～99 的整數',
    )
    expect(button(wrapper, '儲存').attributes('disabled')).toBeDefined()
    await button(wrapper, '還原').trigger('click')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.findAllComponents({ name: 'ElInputNumber' })[3]!.props('modelValue')).toBe(10)
    expect(button(wrapper, '還原').attributes('disabled')).toBeDefined()
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('儲存中整張表單停用，不會重複送出（K10）', async () => {
    const wrapper = mountView()
    await flushPromises()
    await input(wrapper, '付款緩衝').setValue(10)
    let finish: (value: unknown) => void = () => {}
    mocks.update.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    await button(wrapper, '儲存').trigger('click')
    expect(wrapper.get('form').attributes('data-disabled')).toBe('true')
    expect(button(wrapper, '儲存').attributes('disabled')).toBeDefined()
    expect(button(wrapper, '還原').attributes('disabled')).toBeDefined()
    finish({ result: true, data: { ...restaurantSettings, payment_grace_minutes: 10 } })
    await flushPromises()
    expect(wrapper.get('form').attributes('data-disabled')).toBe('false')
    expect(mocks.update).toHaveBeenCalledTimes(1)
  })

  it('讀取失敗只顯示重試，不顯示表單或預設值；重試成功後顯示（K9）', async () => {
    mocks.get.mockRejectedValueOnce(
      new AppError({ status: 500, code: 'UNKNOWN', message: '暫時無法讀取', handled: true }),
    )
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.findComponent({ name: 'BaseLoadError' }).exists()).toBe(true)
    expect(wrapper.find('form').exists()).toBe(false)
    wrapper.getComponent({ name: 'BaseLoadError' }).vm.$emit('retry')
    await flushPromises()
    expect(wrapper.findComponent({ name: 'BaseLoadError' }).exists()).toBe(false)
    expect(wrapper.find('form').exists()).toBe(true)
  })
})
