import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { mealSession } from '../test/mealSessionFixtures'
import type { MealSessionRead } from '../types'
import AdminMealSessionFormDialog from './AdminMealSessionFormDialog.vue'

function mountDialog(editSession: MealSessionRead | null = null): ReturnType<typeof mount> {
  return mount(AdminMealSessionFormDialog, {
    props: { modelValue: true, editSession },
    global: {
      stubs: {
        BaseFormDialog: {
          props: ['title', 'modelValue'],
          emits: ['confirm'],
          template:
            '<section><h2>{{ title }}</h2><slot v-if="modelValue" /><button @click="$emit(\'confirm\')">確認</button></section>',
        },
        ElForm: { template: '<form><slot /></form>' },
        ElFormItem: { props: ['label'], template: '<label>{{ label }}<slot /></label>' },
        ElDatePicker: {
          props: ['modelValue', 'disabled'],
          emits: ['update:modelValue'],
          template:
            '<input :value="modelValue" :disabled="disabled" @input="$emit(\'update:modelValue\', $event.target.value)" />',
        },
        ElTimePicker: {
          props: ['modelValue'],
          emits: ['update:modelValue'],
          template:
            '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
        },
        ElSelect: {
          props: ['modelValue', 'disabled'],
          template: '<select :value="modelValue" :disabled="disabled"><slot /></select>',
        },
        ElOption: {
          props: ['value', 'label'],
          template: '<option :value="value">{{ label }}</option>',
        },
      },
    },
  })
}

enableAutoUnmount(afterEach)
beforeEach(() => vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-02T02:00:00Z')))
afterEach(() => vi.restoreAllMocks())

describe('AdminMealSessionFormDialog', () => {
  it('新增可選截止在前一天，提交台北表單值（H3）', async () => {
    const wrapper = mountDialog()
    for (const [label, value] of [
      ['供餐日', '2026-11-03'],
      ['收單截止日期', '2026-11-02'],
      ['收單截止時間', '10:30'],
      ['取餐開始時間', '11:30'],
      ['取餐結束時間', '13:30'],
    ])
      await wrapper.get(`input[aria-label="${label}"]`).setValue(value)
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        service_date: '2026-11-03',
        meal_type: 'lunch',
        cutoff_date: '2026-11-02',
        cutoff_time: '10:30',
        pickup_start_time: '11:30',
        pickup_end_time: '13:30',
      },
    ])
    expect(wrapper.text()).toContain('新增訂購餐次')
  })

  it.each([
    ['取餐結束時間', '11:00', '取餐結束時間必須晚於取餐開始時間'],
    ['收單截止時間', '12:00', '收單截止不能晚於取餐開始時間'],
    ['收單截止日期', '2026-11-01', '收單截止必須晚於現在'],
  ])('無效 %s 在 emit 前被擋下（H4）', async (label, value, message) => {
    const wrapper = mountDialog(mealSession)
    await wrapper.get(`input[aria-label="${label}"]`).setValue(value)
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(wrapper.get('[role="alert"]').text()).toBe(message)
  })

  it.each(['published', 'closed'] as const)(
    '%s 停用供餐日及餐別；提前截止顯示說明（H8）',
    async (status) => {
      const wrapper = mountDialog({ ...mealSession, status })
      expect(wrapper.get('input[aria-label="供餐日"]').attributes('disabled')).toBeDefined()
      expect(wrapper.get('select').attributes('disabled')).toBeDefined()
      expect(wrapper.text()).toContain('發布後不能修改供餐日或餐別')
      await wrapper.get('input[aria-label="收單截止時間"]').setValue('10:00')
      expect(wrapper.text()).toContain(
        '提前截止等同收單，付款中的顧客可能被退款；要立刻停止接單請用收單',
      )
    },
  )

  it('截止已過只改取餐仍可送出；重新開啟重設內容與錯誤（H14）', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-03T03:00:00Z'))
    const wrapper = mountDialog({ ...mealSession, status: 'published' })
    await wrapper.get('input[aria-label="取餐結束時間"]').setValue('14:00')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('submit')).toHaveLength(1)
    await wrapper.get('input[aria-label="取餐結束時間"]').setValue('10:00')
    await wrapper.get('button').trigger('click')
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true })
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(
      (wrapper.get('input[aria-label="取餐結束時間"]').element as HTMLInputElement).value,
    ).toBe('13:30')
  })

  it('送出中與已取消餐次都不 emit', async () => {
    const wrapper = mountDialog(mealSession)
    await wrapper.setProps({ loading: true })
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
    await wrapper.setProps({ loading: false, editSession: { ...mealSession, status: 'cancelled' } })
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })
})
