import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import BaseDateRangePicker from '@/components/Base/BaseDateRangePicker.vue'
import { createWorkoutMetadata } from '../../test/fixtures'
import WorkoutAnalyticsToolbar from './WorkoutAnalyticsToolbar.vue'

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

const ElSelectStub = defineComponent({
  name: 'ElSelect',
  props: {
    modelValue: { type: Array, required: true },
  },
  emits: {
    'update:modelValue': (value: unknown[]): boolean => Array.isArray(value),
  },
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const ElInputNumberStub = defineComponent({
  name: 'ElInputNumber',
  props: {
    modelValue: { type: Number, default: undefined },
  },
  emits: {
    'update:modelValue': (value: number | null): boolean =>
      value === null || typeof value === 'number',
  },
  setup() {
    return () => h('input', { type: 'number' })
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
  const metadata = createWorkoutMetadata()
  return mount(WorkoutAnalyticsToolbar, {
    props: {
      startDate: '2026-07-01',
      endDate: '2026-07-31',
      sessionTitles: [],
      exerciseParts: [],
      exerciseIds: [7],
      sessionTitleOptions: metadata.session_titles,
      exercisePartOptions: metadata.exercise_parts,
      exerciseOptions: metadata.exercises,
      minWeightThresholds: {},
      loading: false,
    },
    global: {
      components: { BaseDateRangePicker },
      stubs: {
        BaseCard: BaseCardStub,
        ElButton: ElButtonStub,
        ElDatePicker: ElDatePickerStub,
        ElIcon: true,
        ElInputNumber: ElInputNumberStub,
        ElOption: true,
        ElSelect: ElSelectStub,
        IEpCalendar: true,
      },
    },
  })
}

describe('WorkoutAnalyticsToolbar', () => {
  it('所有互動欄位有用途名稱，日期變更遵守夾齊契約', () => {
    const wrapper = mountToolbar()
    const pickers = wrapper.findAllComponents(ElDatePickerStub)
    const selects = wrapper.findAllComponents(ElSelectStub)

    expect(pickers[0]?.attributes('aria-label')).toBe('健身分析開始日期')
    expect(pickers[1]?.attributes('aria-label')).toBe('健身分析結束日期')
    expect(selects.map((select) => select.attributes('aria-label'))).toEqual([
      '訓練標題篩選',
      '訓練部位篩選',
      '訓練動作篩選',
    ])
    expect(wrapper.findComponent(ElInputNumberStub).attributes('aria-label')).toBe(
      '臥推 (胸) 最小重量門檻',
    )

    pickers[0]?.vm.$emit('update:modelValue', '2026-08-01')
    expect(wrapper.emitted('update:startDate')).toEqual([['2026-08-01']])
    expect(wrapper.emitted('update:endDate')).toEqual([['2026-08-01']])
  })

  it('篩選與門檻更新使用 typed emits，按鈕轉交 reset/search', async () => {
    const wrapper = mountToolbar()
    const selects = wrapper.findAllComponents(ElSelectStub)

    selects[0]?.vm.$emit('update:modelValue', ['Push Day'])
    selects[1]?.vm.$emit('update:modelValue', ['胸'])
    selects[2]?.vm.$emit('update:modelValue', [7])
    wrapper.findComponent(ElInputNumberStub).vm.$emit('update:modelValue', 60)

    expect(wrapper.emitted('update:sessionTitles')).toEqual([[['Push Day']]])
    expect(wrapper.emitted('update:exerciseParts')).toEqual([[['胸']]])
    expect(wrapper.emitted('update:exerciseIds')).toEqual([[[7]]])
    expect(wrapper.emitted('update:minWeightThresholds')).toEqual([[{ 7: 60 }]])

    const buttons = wrapper.findAllComponents(ElButtonStub)
    await buttons[0]?.trigger('click')
    await buttons[1]?.trigger('click')
    expect(wrapper.emitted('reset')).toEqual([[]])
    expect(wrapper.emitted('search')).toEqual([[]])
  })
})
