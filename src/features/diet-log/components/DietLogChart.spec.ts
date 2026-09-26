import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createDietDashboard, createMealGroup, createNutritionTarget } from '../test/fixtures'
import DietLogChart from './DietLogChart.vue'

const DonutChartStub = defineComponent({
  name: 'BaseDonutChart',
  props: {
    centerLabel: { type: String, default: '' },
    labels: { type: Array, required: true },
    series: { type: Array, required: true },
    valueFormatter: { type: Function, default: undefined },
  },
  setup(props) {
    return () =>
      h('div', {
        'data-center-label': props.centerLabel,
        'data-labels': props.labels.join(','),
        'data-series': props.series.join(','),
      })
  },
})

function mountChart(
  dashboard: ReturnType<typeof createDietDashboard> | null,
): ReturnType<typeof mount> {
  return mount(DietLogChart, {
    props: { dashboard },
    global: {
      stubs: {
        BaseDonutChart: DonutChartStub,
        ElIcon: true,
      },
    },
  })
}

describe('DietLogChart', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('沒有實際攝取資料時不顯示分析區塊', () => {
    const dashboard = createDietDashboard({
      meal_groups: [createMealGroup({ logs: [], total_calories: 0 })],
    })

    expect(mountChart(dashboard).find('#diet-log-charts').exists()).toBe(false)
    expect(mountChart(null).find('#diet-log-charts').exists()).toBe(false)
  })

  it('有營養目標時建立三張圖並呈現超標狀態', () => {
    const dashboard = createDietDashboard({
      nutrition_target_comparison: createNutritionTarget({
        calories: { consumed: 2200, is_excess: true, remaining: -200, target: 2000 },
      }),
    })
    const wrapper = mountChart(dashboard)
    const charts = wrapper.findAllComponents(DonutChartStub)

    expect(charts).toHaveLength(3)
    expect(charts[0]?.attributes('data-series')).toBe('2200,0')
    expect(charts[1]?.attributes('data-series')).toBe('180,0,0,0')
    expect(charts[2]?.attributes('data-series')).toBe('140,180,280')
    expect(wrapper.text()).toContain('今日熱量已超標 200 kcal')
    for (const chart of charts) {
      const format = chart.props('valueFormatter') as (value: number) => string
      expect(format(123.6)).toBe('124 kcal')
    }
  })

  it('無營養目標時仍顯示餐別與營養素兩圖', () => {
    const wrapper = mountChart(
      createDietDashboard({
        nutrition_target_comparison: null,
      }),
    )

    expect(wrapper.findAllComponents(DonutChartStub)).toHaveLength(2)
    expect(wrapper.findAll('button[aria-label^="顯示第"]')).toHaveLength(2)
  })

  it('提供可命名輪播控制與可收合狀態', async () => {
    const wrapper = mountChart(createDietDashboard())
    const container = wrapper.get<HTMLElement>('#diet-log-charts')
    const scrollTo = vi.fn()
    Object.defineProperty(container.element, 'clientWidth', { configurable: true, value: 320 })
    Object.defineProperty(container.element, 'scrollTo', { configurable: true, value: scrollTo })

    await wrapper.get('button[aria-label="下一張營養圖表"]').trigger('click')
    expect(scrollTo).toHaveBeenCalledWith({ behavior: 'smooth', left: 320 })

    await wrapper.get('button[aria-label="顯示第 3 張營養圖表"]').trigger('click')
    expect(scrollTo).toHaveBeenLastCalledWith({ behavior: 'smooth', left: 640 })

    const toggle = wrapper.get('button[aria-controls="diet-log-charts"]')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('false')
  })
})
