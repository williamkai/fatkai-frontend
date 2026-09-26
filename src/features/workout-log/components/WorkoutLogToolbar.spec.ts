import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BaseDateRangePicker from '@/components/Base/BaseDateRangePicker.vue'
import WorkoutLogToolbar from './WorkoutLogToolbar.vue'

const mocks = vi.hoisted(() => ({
  cancel: vi.fn(),
  schedule: vi.fn(),
}))

vi.mock('@/composables/useDebouncedCallback', () => ({
  useDebouncedCallback: () => ({
    cancel: mocks.cancel,
    flush: vi.fn(),
    schedule: mocks.schedule,
  }),
}))

vi.mock('@/composables/useResponsiveDatePickerPlacement', () => ({
  useResponsiveDatePickerPlacement: () => ({
    pickerPlacement: { value: 'bottom-start' },
    pickerPopperOptions: {},
  }),
}))

const DatePickerStub = defineComponent({
  name: 'ElDatePicker',
  inheritAttrs: false,
  emits: {
    'update:modelValue': (value: string): boolean => value.length > 0,
  },
  setup(_, { attrs, emit }) {
    return () =>
      h('button', {
        ...attrs,
        'data-test': 'date-picker',
        onClick: () =>
          emit(
            'update:modelValue',
            attrs['aria-label'] === '訓練開始日期' ? '2026-08-10' : '2026-07-20',
          ),
      })
  },
})

function mountToolbar(
  options: {
    keyword?: string
    viewMode?: 'week' | 'month' | 'custom'
  } = {},
): ReturnType<typeof mount> {
  return mount(WorkoutLogToolbar, {
    props: {
      anchorDate: new Date(2026, 6, 25),
      dateRange: { end: '2026-07-31', start: '2026-07-01' },
      keyword: options.keyword ?? '',
      viewMode: options.viewMode ?? 'week',
    },
    global: {
      components: { BaseDateRangePicker },
      stubs: { ElDatePicker: DatePickerStub, ElIcon: true },
    },
  })
}

describe('WorkoutLogToolbar', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('關鍵字變更 debounce，Enter 取消 pending 並只立即搜尋一次', async () => {
    const wrapper = mountToolbar()
    const input = wrapper.get('input[aria-label="搜尋訓練紀錄"]')

    await input.setValue('深蹲')
    expect(wrapper.emitted('update:keyword')?.[0]).toEqual(['深蹲'])
    await wrapper.setProps({ keyword: '深蹲' })
    expect(mocks.schedule).toHaveBeenCalledTimes(1)
    await input.trigger('keyup.enter')
    expect(mocks.cancel).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('search')).toHaveLength(1)
  })

  it('清除、模式與前後區間控制都送出 typed event', async () => {
    const wrapper = mountToolbar({ keyword: '腿' })

    await wrapper.get('button[aria-label="清除訓練搜尋"]').trigger('click')
    const month = wrapper.findAll('button').find((button) => button.text() === '本月')
    await month?.trigger('click')
    await wrapper.get('button[aria-label="上一個訓練日期區間"]').trigger('click')
    await wrapper.get('button[aria-label="下一個訓練日期區間"]').trigger('click')

    expect(wrapper.emitted('update:keyword')?.[0]).toEqual([''])
    expect(wrapper.emitted('update:viewMode')?.[0]).toEqual(['month'])
    expect(wrapper.emitted('navigate')).toEqual([[-1], [1]])
  })

  it('自訂日期會夾齊反向區間，僅由 update handler 觸發 fetch', async () => {
    const wrapper = mountToolbar({ viewMode: 'custom' })

    expect(wrapper.find('[aria-label="訓練開始日期"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="訓練結束日期"]').exists()).toBe(true)
    expect(wrapper.findAll('[aria-hidden="true"]')).toHaveLength(2)
    await wrapper.get('[aria-label="訓練開始日期"]').trigger('click')

    expect(wrapper.emitted('update:dateRange')?.[0]).toEqual([
      { end: '2026-08-10', start: '2026-08-10' },
    ])
    expect(wrapper.emitted('search')).toBeUndefined()
  })
})
