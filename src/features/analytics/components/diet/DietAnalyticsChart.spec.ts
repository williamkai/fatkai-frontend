import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import AnalyticsSegmentedControl from '../AnalyticsSegmentedControl.vue'
import { createDietAnalyticsResponse, createDietDaily } from '../../test/fixtures'
import type { DietAnalyticsDailyRow, DietAnalyticsMonthBucket } from '../../types'
import type { MonthInRange } from '../../utils/dietAnalyticsRange'
import DietAnalyticsChart from './DietAnalyticsChart.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

const BaseChartStub = defineComponent({
  name: 'BaseChart',
  props: {
    type: { type: String, default: 'line' },
    categories: { type: Array, default: () => [] },
    series: { type: Array, required: true },
    options: { type: Object, default: () => ({}) },
  },
  setup(props) {
    return () => h('div', { 'data-test': `chart-${props.type}` })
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

interface DietChartProps {
  byMonth: DietAnalyticsMonthBucket[]
  daily: DietAnalyticsDailyRow[]
  selectedMonth: { year: number; month: number } | null
  monthsInRange: MonthInRange[]
}

function mountChart(overrides: Partial<DietChartProps> = {}): VueWrapper {
  const response = createDietAnalyticsResponse()
  return mount(DietAnalyticsChart, {
    props: {
      monthChartMode: 'calories',
      chartMode: 'calories',
      byMonth: response.by_month,
      daily: [
        createDietDaily({ target_date: '2026-07-02', total_calories: 2100 }),
        createDietDaily({ target_date: '2026-07-01', total_calories: 2000 }),
        createDietDaily({ target_date: '2026-07-03', total_calories: 2200 }),
      ],
      selectedMonth: null,
      monthsInRange: [{ year: 2026, month: 7, key: '2026-7', label: '7月' }],
      queryStartDate: '2026-07-01',
      queryEndDate: '2026-07-31',
      ...overrides,
    },
    global: {
      components: { AnalyticsSegmentedControl },
      stubs: {
        BaseCard: BaseCardStub,
        BaseChart: BaseChartStub,
        BaseEmptyState: BaseEmptyStateStub,
      },
    },
  })
}

describe('DietAnalyticsChart', () => {
  it('每日資料不論 API 順序都以日期由早到晚繪圖', () => {
    const wrapper = mountChart()
    const lineChart = wrapper
      .findAllComponents(BaseChartStub)
      .find((chart) => chart.props('type') === 'line')

    expect(lineChart?.props('categories')).toEqual(['2026-07-01', '2026-07-02', '2026-07-03'])
    expect((lineChart?.props('series') as Array<{ data: number[] }>)[0]?.data).toEqual([
      2000, 2100, 2200,
    ])
    expect(wrapper.text()).toContain('2026-07-01 ~ 2026-07-03，共 3 個記錄日')
  })

  it('無月份與無每日資料時各顯示明確 empty reason', () => {
    const wrapper = mountChart({
      byMonth: [],
      monthsInRange: [],
      daily: [],
    })

    expect(wrapper.text()).toContain('查詢區間內尚無月份資料')
    expect(wrapper.text()).toContain('所選期間無任何紀錄')
    expect(wrapper.find('[data-test="chart-bar"]').exists()).toBe(false)
  })

  it('單一日期不繪製趨勢，模式按鈕更新兩個 v-model', async () => {
    const wrapper = mountChart({
      daily: [createDietDaily()],
      selectedMonth: { year: 2026, month: 7 },
    })

    expect(wrapper.text()).toContain('2026 年 7 月每日趨勢')
    expect(wrapper.text()).toContain('資料點不足，暫時無法顯示趨勢圖')

    const buttons = wrapper.findAll('button')
    await buttons[1]?.trigger('click')
    await buttons[3]?.trigger('click')
    expect(wrapper.emitted('update:monthChartMode')).toEqual([['macros']])
    expect(wrapper.emitted('update:chartMode')).toEqual([['macros']])
  })
})
