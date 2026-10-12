import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BaseDateRangePicker from '@/components/Base/BaseDateRangePicker.vue'
import BodyMetricChartToolbar from './BodyMetricChartToolbar.vue'

vi.mock('@/composables/useResponsiveDatePickerPlacement', () => ({
  useResponsiveDatePickerPlacement: () => ({
    pickerPlacement: { value: 'bottom-start' },
    pickerPopperOptions: {},
  }),
}))

const DatePickerStub = defineComponent({
  name: 'ElDatePicker',
  inheritAttrs: false,
  props: { modelValue: String },
  emits: {
    'update:modelValue': (value: string): boolean => value.length > 0,
  },
  setup(props, { attrs, emit }) {
    return () =>
      h('button', {
        ...attrs,
        'data-test': 'date-picker',
        'data-value': props.modelValue,
        onClick: () => emit('update:modelValue', '2026-07-10'),
      })
  },
})

describe('BodyMetricChartToolbar', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-25T12:00:00+08:00'))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  function mountToolbar(): ReturnType<typeof mount> {
    return mount(BodyMetricChartToolbar, {
      global: {
        components: { BaseDateRangePicker },
        stubs: {
          ElDatePicker: DatePickerStub,
          ElIcon: true,
        },
      },
    })
  }

  it('S27：裝置日期仍在前一月時，預設圖表使用台北本月', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    vi.setSystemTime(new Date('2026-09-01T02:00:00Z'))
    const wrapper = mountToolbar()
    expect(wrapper.emitted('range-change')?.[0]).toEqual([
      { start: '2026-09-01', end: '2026-09-30' },
    ])
    wrapper.unmount()
  })

  it('掛載立即送出本月範圍，前後切換維持完整月份', async () => {
    const wrapper = mountToolbar()

    expect(wrapper.emitted('range-change')?.[0]).toEqual([
      { end: '2026-07-31', start: '2026-07-01' },
    ])
    await wrapper.get('button[aria-label="上一個日期區間"]').trigger('click')
    expect(wrapper.emitted('range-change')?.[1]).toEqual([
      { end: '2026-06-30', start: '2026-06-01' },
    ])
    await wrapper.get('button[aria-label="下一個日期區間"]').trigger('click')
    expect(wrapper.emitted('range-change')?.[2]).toEqual([
      { end: '2026-07-31', start: '2026-07-01' },
    ])
  })

  it('1/31 往後切月顯示完整 2 月，不溢位到 3 月', async () => {
    vi.setSystemTime(new Date(2026, 0, 31, 12))
    const wrapper = mountToolbar()

    await wrapper.get('button[aria-label="下一個日期區間"]').trigger('click')
    expect(wrapper.emitted('range-change')?.slice(-1)[0]).toEqual([
      { end: '2026-02-28', start: '2026-02-01' },
    ])
  })

  it('週模式計算週一至週日，自訂模式提供具名稱日期欄位', async () => {
    const wrapper = mountToolbar()
    const week = wrapper.findAll('button').find((button) => button.text() === '本週')
    const custom = wrapper.findAll('button').find((button) => button.text() === '自訂')

    await week?.trigger('click')
    expect(wrapper.emitted('range-change')?.slice(-1)[0]).toEqual([
      { end: '2026-07-26', start: '2026-07-20' },
    ])

    await custom?.trigger('click')
    expect(wrapper.find('[aria-label="圖表開始日期"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="圖表結束日期"]').exists()).toBe(true)
    expect(wrapper.findAll('[aria-hidden="true"]')).toHaveLength(2)
    await wrapper.get('[aria-label="圖表開始日期"]').trigger('click')
    expect(wrapper.emitted('range-change')?.slice(-1)[0]?.[0]).toMatchObject({
      start: '2026-07-10',
    })
  })
})
