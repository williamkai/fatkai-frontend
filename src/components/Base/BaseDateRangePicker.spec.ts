import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import BaseDateRangePicker from './BaseDateRangePicker.vue'

vi.mock('@/composables/useResponsiveDatePickerPlacement', () => ({
  useResponsiveDatePickerPlacement: () => ({
    pickerPlacement: 'bottom',
    pickerPopperOptions: {},
  }),
}))

const ElDatePickerStub = defineComponent({
  name: 'ElDatePicker',
  props: {
    modelValue: { type: String, default: undefined },
  },
  emits: {
    'update:modelValue': (value: string): boolean => Boolean(value),
  },
  setup() {
    return () => h('button', { 'data-test': 'date-picker' })
  },
})

function mountPicker(props: Partial<InstanceType<typeof BaseDateRangePicker>['$props']> = {}) {
  return mount(BaseDateRangePicker, {
    props: {
      startDate: '2026-07-01',
      endDate: '2026-07-31',
      startAriaLabel: '開始日期',
      endAriaLabel: '結束日期',
      ...props,
    },
    global: {
      stubs: {
        ElDatePicker: ElDatePickerStub,
        ElIcon: true,
        IEpCalendar: true,
      },
    },
  })
}

describe('BaseDateRangePicker', () => {
  it('依 aria-label props 渲染兩個日期選擇器並顯示目前日期', () => {
    const wrapper = mountPicker()
    const pickers = wrapper.findAllComponents(ElDatePickerStub)

    expect(pickers[0]?.attributes('aria-label')).toBe('開始日期')
    expect(pickers[1]?.attributes('aria-label')).toBe('結束日期')
    expect(wrapper.text()).toContain('2026-07-01')
    expect(wrapper.text()).toContain('2026-07-31')
  })

  it('起日晚於迄日時，夾齊兩端後才 emit', () => {
    const wrapper = mountPicker({ startDate: '2026-07-01', endDate: '2026-07-31' })
    const pickers = wrapper.findAllComponents(ElDatePickerStub)

    pickers[0]?.vm.$emit('update:modelValue', '2026-08-05')

    expect(wrapper.emitted('update:startDate')).toEqual([['2026-08-05']])
    expect(wrapper.emitted('update:endDate')).toEqual([['2026-08-05']])
    expect(wrapper.emitted('change')).toEqual([[{ start: '2026-08-05', end: '2026-08-05' }]])
  })

  it('bordered=false 時不渲染外框樣式，供已有外框的工具列嵌入', () => {
    expect(mountPicker().classes()).toContain('border-dashed')
    expect(mountPicker({ bordered: false }).classes()).not.toContain('border-dashed')
  })

  it('未帶入日期時退回 placeholder 文字', () => {
    const wrapper = mountPicker({ startDate: '', endDate: '' })

    expect(wrapper.text()).toContain('開始日期')
    expect(wrapper.text()).toContain('結束日期')
  })
})
