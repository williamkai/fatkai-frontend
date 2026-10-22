import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDietDashboard, createMealGroup, createNutritionTarget } from '../test/fixtures'
import DietLogSummary from './DietLogSummary.vue'

vi.mock('@/composables/useResponsiveDatePickerPlacement', () => ({
  useResponsiveDatePickerPlacement: () => ({
    pickerPlacement: { value: 'bottom-start' },
    pickerPopperOptions: {},
  }),
}))

const DatePickerStub = defineComponent({
  name: 'ElDatePicker',
  inheritAttrs: false,
  props: { modelValue: { type: String, required: true } },
  emits: {
    'update:modelValue': (value: string): boolean => value.length > 0,
  },
  setup(props, { attrs, emit }) {
    return () =>
      h('button', {
        ...attrs,
        'data-test': 'date-picker',
        'data-value': props.modelValue,
        onClick: () => emit('update:modelValue', '2026-07-20'),
      })
  },
})

function mountSummary(
  options: {
    dashboard?: ReturnType<typeof createDietDashboard> | null
    loading?: boolean
    modelValue?: string
  } = {},
): ReturnType<typeof mount> {
  return mount(DietLogSummary, {
    props: {
      dashboard: options.dashboard === undefined ? createDietDashboard() : options.dashboard,
      loading: options.loading ?? false,
      modelValue: options.modelValue ?? '2026-07-25',
    },
    global: {
      stubs: {
        ElDatePicker: DatePickerStub,
        ElIcon: true,
      },
    },
  })
}

describe('DietLogSummary', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-25T12:00:00+08:00'))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it('有目標時呈現攝取、目標、營養素與具語意進度', () => {
    const wrapper = mountSummary()
    const progress = wrapper.get('[role="progressbar"]')

    expect(wrapper.text()).toContain('600 kcal')
    expect(wrapper.text()).toContain('目標 2000 kcal')
    expect(wrapper.text()).toContain('蛋白質')
    expect(wrapper.text()).toContain('50')
    expect(wrapper.text()).toContain('/ 120 g')
    expect(progress.attributes('aria-valuenow')).toBe('600')
    expect(progress.attributes('aria-valuemax')).toBe('2000')
  })

  it('以台北曆日判斷飲食摘要的今天標籤，不受裝置時區影響', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    // 台北 2026-07-25 03:00，洛杉磯仍是 07-24
    vi.setSystemTime(new Date('2026-07-24T19:00:00Z'))

    const wrapper = mountSummary({ modelValue: '2026-07-25' })

    expect(wrapper.text()).toContain('今天')
  })

  it('沒有目標時由餐別與 macro calories 換算顯示，且不建立進度條', () => {
    const wrapper = mountSummary({
      dashboard: createDietDashboard({
        meal_groups: [
          createMealGroup({ total_calories: 180 }),
          createMealGroup({ meal_type: 'lunch', total_calories: 220 }),
        ],
        nutrition_target_comparison: null,
      }),
    })

    expect(wrapper.text()).toContain('400 kcal')
    expect(wrapper.text()).toContain('35')
    expect(wrapper.text()).toContain('20')
    expect(wrapper.text()).toContain('70')
    expect(wrapper.find('[role="progressbar"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('請先建立體態紀錄以顯示目標')
  })

  it('可用前後按鈕與日期欄位切換日期', async () => {
    const wrapper = mountSummary()

    await wrapper.get('button[aria-label="前一天"]').trigger('click')
    await wrapper.get('button[aria-label="後一天"]').trigger('click')
    await wrapper.get('[aria-label="飲食紀錄日期"]').trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([
      ['2026-07-24'],
      ['2026-07-26'],
      ['2026-07-20'],
    ])
  })

  it('超標與載入狀態仍保留可理解的提示', () => {
    const wrapper = mountSummary({
      dashboard: createDietDashboard({
        nutrition_target_comparison: createNutritionTarget({
          calories: { consumed: 2200, is_excess: true, remaining: -200, target: 2000 },
        }),
      }),
      loading: true,
    })

    expect(wrapper.text()).toContain('超標！')
    expect(wrapper.get('[role="status"]').attributes('aria-label')).toBe('正在載入飲食摘要')
  })
})
