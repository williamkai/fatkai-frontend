import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import AdminMealSessionToolbar from './AdminMealSessionToolbar.vue'

enableAutoUnmount(afterEach)

function mountToolbar(): ReturnType<typeof mount> {
  return mount(AdminMealSessionToolbar, {
    props: {
      startDate: '2026-11-02',
      endDate: '2026-11-04',
      status: null,
      mealType: null,
      order: 'asc',
    },
    global: {
      stubs: {
        ElDatePicker: {
          name: 'ElDatePicker',
          props: ['modelValue', 'disabledDate'],
          emits: ['update:modelValue'],
          template: '<input />',
        },
        ElSelect: {
          name: 'ElSelect',
          props: ['modelValue'],
          emits: ['change'],
          template: '<select><slot /></select>',
        },
        ElOption: true,
        ElButton: { template: '<button><slot /></button>' },
      },
    },
  })
}

describe('AdminMealSessionToolbar（H18）', () => {
  it('選擇器停用反向日期範圍；手動輸入反向日期也不搜尋', () => {
    const wrapper = mountToolbar()
    const dates = wrapper.findAllComponents({ name: 'ElDatePicker' })
    const startDisabled = dates[0]!.props('disabledDate') as (date: Date) => boolean
    const endDisabled = dates[1]!.props('disabledDate') as (date: Date) => boolean
    expect(startDisabled(new Date(2026, 10, 5))).toBe(true)
    expect(endDisabled(new Date(2026, 10, 1))).toBe(true)
    expect(endDisabled(new Date(2026, 10, 2))).toBe(false)
    dates[1]!.vm.$emit('update:modelValue', '2026-11-01')
    dates[0]!.vm.$emit('update:modelValue', '2026-11-05')
    expect(wrapper.emitted('search')).toBeUndefined()
  })

  it('清除開始日可查過去；日期、狀態、餐別、方向變更均搜尋', () => {
    const wrapper = mountToolbar()
    const dates = wrapper.findAllComponents({ name: 'ElDatePicker' })
    dates[0]!.vm.$emit('update:modelValue', null)
    dates[1]!.vm.$emit('update:modelValue', '2026-11-03')
    const selects = wrapper.findAllComponents({ name: 'ElSelect' })
    selects[0]!.vm.$emit('change', 'published')
    selects[1]!.vm.$emit('change', 'dinner')
    selects[2]!.vm.$emit('change', 'desc')
    expect(wrapper.emitted('update:startDate')).toEqual([[undefined]])
    expect(wrapper.emitted('update:endDate')).toEqual([['2026-11-03']])
    expect(wrapper.emitted('update:status')).toEqual([['published']])
    expect(wrapper.emitted('update:mealType')).toEqual([['dinner']])
    expect(wrapper.emitted('update:order')).toEqual([['desc']])
    expect(wrapper.emitted('search')).toHaveLength(5)
  })
})
