import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import BaseDateRangePicker from '@/components/Base/BaseDateRangePicker.vue'
import DietAnalyticsToolbar from './DietAnalyticsToolbar.vue'

vi.mock('@/composables/useResponsiveDatePickerPlacement', () => ({
  useResponsiveDatePickerPlacement: () => ({
    pickerPlacement: 'bottom',
    pickerPopperOptions: {},
  }),
}))

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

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

const ElButtonStub = defineComponent({
  name: 'ElButton',
  emits: ['click'],
  setup(_, { emit, slots }) {
    return () => h('button', { onClick: () => emit('click') }, slots.default?.())
  },
})

function mountToolbar() {
  return mount(DietAnalyticsToolbar, {
    props: {
      startDate: '2026-07-01',
      endDate: '2026-07-31',
      loading: false,
    },
    global: {
      components: { BaseDateRangePicker },
      stubs: {
        BaseCard: BaseCardStub,
        ElButton: ElButtonStub,
        ElDatePicker: ElDatePickerStub,
        ElIcon: true,
        IEpCalendar: true,
      },
    },
  })
}

describe('DietAnalyticsToolbar', () => {
  it('日期 picker 有名稱，起日超過迄日時同時夾齊兩端', () => {
    const wrapper = mountToolbar()
    const pickers = wrapper.findAllComponents(ElDatePickerStub)

    expect(pickers[0]?.attributes('aria-label')).toBe('飲食分析開始日期')
    expect(pickers[1]?.attributes('aria-label')).toBe('飲食分析結束日期')
    pickers[0]?.vm.$emit('update:modelValue', '2026-08-05')

    expect(wrapper.emitted('update:startDate')).toEqual([['2026-08-05']])
    expect(wrapper.emitted('update:endDate')).toEqual([['2026-08-05']])
  })

  it('重設與套用按鈕轉交對應事件', async () => {
    const wrapper = mountToolbar()
    const buttons = wrapper.findAllComponents(ElButtonStub)

    await buttons[0]?.trigger('click')
    await buttons[1]?.trigger('click')

    expect(wrapper.emitted('reset')).toEqual([[]])
    expect(wrapper.emitted('search')).toEqual([[]])
  })
})
