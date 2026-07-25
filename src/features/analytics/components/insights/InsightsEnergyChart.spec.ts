import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createInsightsDaily, createInsightsGoalProgress } from '../../test/fixtures'
import type { InsightsDailyPoint, InsightsGoalProgress, InsightsTdeeConfidence } from '../../types'
import type { DietGapRange } from '../../utils/dietGapsFromDaily'
import InsightsEnergyChart from './InsightsEnergyChart.vue'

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

const LegendStub = defineComponent({
  name: 'InsightsEnergyChartLegend',
  props: {
    items: { type: Array, required: true },
  },
  setup() {
    return () => h('div', { 'data-test': 'legend' })
  },
})

const ElAlertStub = defineComponent({
  name: 'ElAlert',
  props: {
    title: { type: String, required: true },
  },
  setup(props) {
    return () => h('div', { 'data-test': 'alert' }, props.title)
  },
})

interface EnergyChartProps {
  daily: InsightsDailyPoint[]
  dietGapRanges: DietGapRange[]
  tdeeConfidence: InsightsTdeeConfidence | null
  goalProgress?: InsightsGoalProgress | null
  canShow: boolean
}

function mountChart(overrides: Partial<EnergyChartProps> = {}): VueWrapper {
  return mount(InsightsEnergyChart, {
    props: {
      daily: [createInsightsDaily(), createInsightsDaily({ target_date: '2026-07-02' })],
      dietGapRanges: [],
      tdeeConfidence: 'high',
      goalProgress: createInsightsGoalProgress(),
      canShow: true,
      ...overrides,
    },
    global: {
      stubs: {
        BaseCard: BaseCardStub,
        BaseChart: BaseChartStub,
        BaseEmptyState: BaseEmptyStateStub,
        ElAlert: ElAlertStub,
        InsightsEnergyChartLegend: LegendStub,
      },
    },
  })
}

describe('InsightsEnergyChart', () => {
  beforeEach(() => {
    mocks.isDark = false
  })

  it('後端明確不可計算時顯示原因，不渲染圖表或圖例', () => {
    const wrapper = mountChart({ canShow: false })

    expect(wrapper.text()).toContain('無法繪製熱量趨勢')
    expect(wrapper.find('[data-test="chart"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="legend"]').exists()).toBe(false)
  })

  it('只有一個有效日期時顯示資料不足', () => {
    const wrapper = mountChart({ daily: [createInsightsDaily()] })

    expect(wrapper.text()).toContain('資料點不足，暫時無法顯示趨勢圖')
    expect(wrapper.find('[data-test="chart"]').exists()).toBe(false)
  })

  it('兩個有效日期渲染 chart／legend，並保留 maintenance 說明', () => {
    const wrapper = mountChart()
    const chart = wrapper.findComponent(BaseChartStub)

    expect(wrapper.find('[data-test="legend"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('長期低於基礎代謝不建議')
    expect(chart.props('categories')).toEqual(['7/1', '7/2'])
    expect(
      (chart.props('series') as Array<{ name: string }>).map((series) => series.name),
    ).toContain('建議目標')
  })

  it('已達標時顯示維持提示並隱藏計畫與校正 series', () => {
    const wrapper = mountChart({
      goalProgress: createInsightsGoalProgress({ goal_status: 'reached' }),
    })
    const series = wrapper.findComponent(BaseChartStub).props('series') as Array<{
      name: string
    }>

    expect(wrapper.get('[data-test="alert"]').text()).toBe('已達目標體重')
    expect(series.map((item) => item.name)).not.toContain('計畫目標')
    expect(series.map((item) => item.name)).not.toContain('建議目標')
  })
})
