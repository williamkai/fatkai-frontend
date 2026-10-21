import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBodyMetric } from '../test/fixtures'
import BodyMetricSummary from './BodyMetricSummary.vue'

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
        'data-value': props.modelValue,
        onClick: () => emit('update:modelValue', '2026-07-20'),
      })
  },
})

describe('BodyMetricSummary', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-25T12:00:00+08:00'))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  function mountSummary(
    current: ReturnType<typeof createBodyMetric> | null,
    modelValue = '2026-07-25',
  ): ReturnType<typeof mount> {
    return mount(BodyMetricSummary, {
      props: { current, loading: false, modelValue },
      global: {
        stubs: {
          ElDatePicker: DatePickerStub,
          ElIcon: true,
        },
      },
    })
  }

  it('顯示今天完整摘要、目標熱量與熱量缺口', () => {
    const wrapper = mountSummary(createBodyMetric())

    expect(wrapper.text()).toContain('今天')
    expect(wrapper.text()).toContain('2200')
    expect(wrapper.text()).toContain('目標熱量：1900 kcal')
    expect(wrapper.text()).toContain('熱量缺口：-300 kcal')
    expect(wrapper.text()).toContain('減脂')
    expect(wrapper.find('[aria-label="摘要日期"]').exists()).toBe(true)
  })

  it('date-only 日期以台北曆日判斷今天標籤，不受裝置時區影響', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    // 台北 2026-07-25 03:00，洛杉磯仍是 07-24
    vi.setSystemTime(new Date('2026-07-24T19:00:00Z'))

    const wrapper = mountSummary(null, '2026-07-25')

    expect(wrapper.text()).toContain('今天')
  })

  it('前後日按鈕與 date picker 更新 v-model', async () => {
    const wrapper = mountSummary(createBodyMetric())

    await wrapper.get('button[aria-label="前一天"]').trigger('click')
    await wrapper.get('button[aria-label="後一天"]').trigger('click')
    await wrapper.get('[aria-label="摘要日期"]').trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([
      ['2026-07-24'],
      ['2026-07-26'],
      ['2026-07-20'],
    ])
  })

  it('沿用過往資料時標示來源日期，無資料時顯示缺值', () => {
    const historical = mountSummary(createBodyMetric({ record_date: '2026-07-20' }), '2026-07-25')
    expect(historical.text()).toContain('沿用 7/20 數據')

    const empty = mountSummary(null)
    expect(empty.text()).toContain('尚未有紀錄')
    expect(empty.text()).toContain('--')
    expect(empty.text()).toContain('請補充身高')
  })
})
