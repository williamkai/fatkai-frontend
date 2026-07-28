import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createEnergyBalanceInsightsResponse,
  createInsightsDaily,
  createInsightsGoalProgress,
} from '../../test/fixtures'
import type { InsightsDailyPoint, InsightsGoalProgress, InsightsMeta } from '../../types'
import InsightsWeightChart from './InsightsWeightChart.vue'

const mocks = vi.hoisted(() => ({
  isDark: false,
}))

vi.mock('@/stores/theme', () => ({
  useThemeStore: () => mocks,
}))

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

const BaseChartStub = defineComponent({
  name: 'BaseChart',
  props: {
    categories: { type: Array, default: () => [] },
    series: { type: Array, required: true },
  },
  setup() {
    return () => h('div', { 'data-test': 'chart' })
  },
})

const BaseEmptyStateStub = defineComponent({
  name: 'BaseEmptyState',
  props: {
    title: { type: String, required: true },
  },
  setup(props) {
    return () => h('div', { 'data-test': 'empty' }, props.title)
  },
})

interface WeightChartProps {
  daily: InsightsDailyPoint[]
  meta: InsightsMeta
  goalProgress?: InsightsGoalProgress | null
}

function mountChart(overrides: Partial<WeightChartProps> = {}): VueWrapper {
  return mount(InsightsWeightChart, {
    props: {
      daily: [createInsightsDaily()],
      meta: createEnergyBalanceInsightsResponse().meta,
      goalProgress: null,
      ...overrides,
    },
    global: {
      stubs: {
        BaseCard: BaseCardStub,
        BaseChart: BaseChartStub,
        BaseEmptyState: BaseEmptyStateStub,
      },
    },
  })
}

describe('InsightsWeightChart', () => {
  beforeEach(() => {
    mocks.isDark = false
  })

  it('同一天同時有實測與推估仍只算一個日期，顯示資料不足', () => {
    const wrapper = mountChart()

    expect(wrapper.text()).toContain('資料點不足，暫時無法顯示體重趨勢')
    expect(wrapper.find('[data-test="chart"]').exists()).toBe(false)
  })

  it('兩個不同日期才渲染圖表，series 保持實測與推估兩條', () => {
    const wrapper = mountChart({
      daily: [
        createInsightsDaily(),
        createInsightsDaily({ target_date: '2026-07-02', weight_kg: 69.8 }),
      ],
    })
    const chart = wrapper.findComponent(BaseChartStub)

    expect(chart.props('categories')).toEqual(['7/1', '7/2'])
    expect((chart.props('series') as Array<{ name: string }>).map((series) => series.name)).toEqual(
      ['實測體重 (kg)', '推估體重 (kg)'],
    )
  })

  it('進行中但兩種 ETA 都無法估算時顯示提示；達標後不顯示', async () => {
    const goal = createInsightsGoalProgress({
      eta_date_from_weight: null,
      eta_date_from_energy: null,
    })
    const wrapper = mountChart({ goalProgress: goal })

    expect(wrapper.text()).toContain('目前趨勢無法估算達標日')

    await wrapper.setProps({
      goalProgress: { ...goal, goal_status: 'reached' },
    })
    expect(wrapper.text()).not.toContain('目前趨勢無法估算達標日')
  })
})
