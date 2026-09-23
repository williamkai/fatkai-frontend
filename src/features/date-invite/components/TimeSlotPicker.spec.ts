import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { ElDatePickerStub, ElRadioButtonStub, ElRadioGroupStub } from '../test/componentStubs'
import type { TimeSlot } from '../types'
import TimeSlotPicker from './TimeSlotPicker.vue'

const stubs = {
  ElDatePicker: ElDatePickerStub,
  ElRadioGroup: ElRadioGroupStub,
  ElRadioButton: ElRadioButtonStub,
}

function mountPicker(modelValue: TimeSlot[]): ReturnType<typeof mount> {
  return mount(TimeSlotPicker, {
    props: {
      modelValue,
      availableStartAt: '2026-10-01T00:00:00+08:00',
      availableEndAt: '2026-10-31T23:59:59+08:00',
    },
    global: { stubs },
  })
}

describe('TimeSlotPicker', () => {
  it('沒有已選日期時不顯示時段選擇區塊', () => {
    const wrapper = mountPicker([])
    expect(wrapper.find('[data-test="radio-group"]').exists()).toBe(false)
  })

  it('每個已選日期都會顯示一組時段選項，且依日期字串排序', () => {
    const wrapper = mountPicker([
      { date: '2026-10-11', period: 'evening' },
      { date: '2026-10-10', period: 'morning' },
    ])

    expect(wrapper.text().indexOf('2026-10-10')).toBeLessThan(wrapper.text().indexOf('2026-10-11'))
    expect(wrapper.findAll('[data-test="radio-group"]')).toHaveLength(2)
  })

  it('選擇日期後送出 update:modelValue，既有日期沿用原時段，新日期預設 full_day', async () => {
    const wrapper = mountPicker([{ date: '2026-10-10', period: 'evening' }])

    await wrapper.get('[data-test="date-picker"]').trigger('click')

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([
      [
        { date: '2026-10-10', period: 'evening' },
        { date: '2026-10-11', period: 'full_day' },
      ],
    ])
  })

  it('切換時段時只更新對應日期的 period', async () => {
    const wrapper = mountPicker([
      { date: '2026-10-10', period: 'morning' },
      { date: '2026-10-11', period: 'evening' },
    ])

    const radioOptions = wrapper.findAll('[data-test="radio-option"]')
    const eveningOptionForFirstDate = radioOptions.find(
      (el) => el.attributes('data-value') === 'evening',
    )
    await eveningOptionForFirstDate?.trigger('click')

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([
      [
        { date: '2026-10-10', period: 'evening' },
        { date: '2026-10-11', period: 'evening' },
      ],
    ])
  })

  it('disabledDate 依可行時間範圍判斷是否停用', () => {
    const wrapper = mountPicker([])
    const datePicker = wrapper.findComponent(ElDatePickerStub)
    const disabledDate = datePicker.props('disabledDate') as (date: Date) => boolean

    expect(disabledDate(new Date('2026-09-30T00:00:00'))).toBe(true)
    expect(disabledDate(new Date('2026-10-15T00:00:00'))).toBe(false)
    expect(disabledDate(new Date('2026-11-01T00:00:00'))).toBe(true)
  })

  it('UTC 回應跨日時以台北曆日決定可選日期', () => {
    const wrapper = mount(TimeSlotPicker, {
      props: {
        modelValue: [],
        availableStartAt: '2026-10-09T16:00:00Z',
        availableEndAt: '2026-10-12T15:59:59Z',
      },
      global: { stubs },
    })
    const disabledDate = wrapper.findComponent(ElDatePickerStub).props('disabledDate') as (
      date: Date,
    ) => boolean

    expect(disabledDate(new Date('2026-10-09T00:00:00'))).toBe(true)
    expect(disabledDate(new Date('2026-10-10T00:00:00'))).toBe(false)
    expect(disabledDate(new Date('2026-10-12T00:00:00'))).toBe(false)
    expect(disabledDate(new Date('2026-10-13T00:00:00'))).toBe(true)
  })
})
