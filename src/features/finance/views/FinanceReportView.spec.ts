import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ElOptionStub, ElSelectStub, SlotStub } from '../test/componentStubs'
import { createMonthlyReport, createTrendReport } from '../test/fixtures'
import FinanceReportView from './FinanceReportView.vue'

const mocks = vi.hoisted(() => ({
  amountHidden: { current: null as { value: boolean } | null },
  createState: vi.fn(),
  maskAmount: vi.fn((value: string): string => value),
}))

vi.mock('../composables/useFinanceReports', () => ({
  useFinanceReports: () => mocks.createState(),
}))

vi.mock('../composables/useFinancePrivacy', async () => {
  const { ref: vueRef } = await import('vue')
  const amountHidden = vueRef(false)
  mocks.amountHidden.current = amountHidden
  return {
    useFinancePrivacy: () => ({
      amountHidden,
      maskAmount: mocks.maskAmount,
      toggleAmountHidden: vi.fn(),
    }),
  }
})

const BaseDonutChartStub = defineComponent({
  name: 'BaseDonutChart',
  props: {
    centerFormatter: { type: Function, required: true },
    labels: { type: Array, required: true },
    series: { type: Array, required: true },
    valueFormatter: { type: Function, required: true },
  },
  setup(props) {
    const centerFormatter = props.centerFormatter as () => string
    const valueFormatter = props.valueFormatter as (value: number) => string
    return () =>
      h(
        'div',
        {
          'data-test': 'donut',
          'data-center': centerFormatter(),
          'data-value': valueFormatter(Number(props.series[0] ?? 0)),
        },
        props.labels.join(','),
      )
  },
})

const CategoryTransactionDrawerStub = defineComponent({
  name: 'CategoryTransactionDrawer',
  props: {
    visible: { type: Boolean, required: true },
    filter: { type: Object, default: null },
  },
  setup: () => () => h('div'),
})

const BaseChartStub = defineComponent({
  name: 'BaseChart',
  props: {
    categories: { type: Array, required: true },
    series: { type: Array, required: true },
    options: { type: Object, required: true },
  },
  setup(props) {
    return () =>
      h(
        'div',
        {
          'data-test': 'trend-chart',
          'data-categories': props.categories.join(','),
          'data-series-count': props.series.length,
        },
        'trend',
      )
  },
})

function setState(hasData: boolean): ReturnType<typeof ref<number>> {
  const trendMonths = ref(6)
  mocks.createState.mockReturnValue({
    isMonthlyLoading: ref(false),
    isTrendLoading: ref(false),
    monthlyReport: ref(
      hasData
        ? createMonthlyReport({
            expense_breakdown: [
              {
                amount: 30000,
                category_color: null,
                category_icon: '🍜',
                category_id: 3,
                category_name: '餐飲',
                percentage: 100,
              },
            ],
            income_breakdown: [
              {
                amount: 60000,
                category_color: '#10b981',
                category_icon: '💰',
                category_id: 4,
                category_name: '薪資',
                percentage: 100,
              },
            ],
          })
        : null,
    ),
    selectedMonth: ref(7),
    selectedYear: ref(2026),
    trendMonths,
    trendReport: ref(hasData ? createTrendReport() : null),
  })
  return trendMonths
}

function mountView(): ReturnType<typeof mount> {
  return mount(FinanceReportView, {
    global: {
      stubs: {
        BaseCard: SlotStub,
        BaseChart: BaseChartStub,
        BaseDonutChart: BaseDonutChartStub,
        BaseLoading: true,
        CategoryTransactionDrawer: CategoryTransactionDrawerStub,
        ElOption: ElOptionStub,
        ElSelect: ElSelectStub,
      },
    },
  })
}

describe('FinanceReportView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.maskAmount.mockImplementation((value: string): string => value)
  })

  it('渲染月報分類、圖表資料與趨勢序列', () => {
    setState(true)
    const wrapper = mountView()

    expect(wrapper.text()).toContain('$60,000')
    expect(wrapper.text()).toContain('🍜 餐飲')
    expect(wrapper.text()).toContain('💰 薪資')
    expect(wrapper.findAll('[data-test="donut"]')).toHaveLength(2)
    expect(wrapper.get('[data-test="donut"]').attributes('data-center')).toBe('$30,000')
    expect(wrapper.get('[data-test="trend-chart"]').attributes('data-categories')).toBe('2026/7')
    expect(wrapper.get('[data-test="trend-chart"]').attributes('data-series-count')).toBe('3')
    expect(wrapper.find('[aria-label="月報年份"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="月報月份"]').exists()).toBe(true)
  })

  it('點分類「明細」開啟抽屜並帶著分類、類型與該月起訖日', async () => {
    setState(true)
    const wrapper = mountView()
    const drawer = (): { visible: boolean; filter: unknown } =>
      wrapper.getComponent({ name: 'CategoryTransactionDrawer' }).props() as never
    expect(drawer().visible).toBe(false)

    await wrapper.get('[aria-label="查看餐飲明細"]').trigger('click')
    expect(drawer().visible).toBe(true)
    expect(drawer().filter).toEqual({
      categoryId: 3,
      categoryName: '餐飲',
      transactionType: 'expense',
      startDate: '2026-07-01',
      endDate: '2026-07-31',
    })

    await wrapper.get('[aria-label="查看薪資明細"]').trigger('click')
    expect(drawer().filter).toMatchObject({ categoryId: 4, transactionType: 'income' })
  })

  it('未分類（category_id 為 null）的列不提供明細按鈕', () => {
    setState(true)
    const state = mocks.createState() as {
      monthlyReport: { value: { expense_breakdown: unknown[] } }
    }
    state.monthlyReport.value.expense_breakdown = [
      {
        amount: 100,
        category_color: null,
        category_icon: null,
        category_id: null,
        category_name: '未分類',
        percentage: 100,
      },
    ]
    mocks.createState.mockReturnValue(state)
    const wrapper = mountView()

    expect(wrapper.text()).toContain('未分類')
    expect(wrapper.find('[aria-label="查看未分類明細"]').exists()).toBe(false)
  })

  it('privacy mask 同時保護摘要、明細與圓餅圖 formatter', () => {
    setState(true)
    mocks.maskAmount.mockReturnValue('****')
    const wrapper = mountView()

    expect(wrapper.text()).toContain('****')
    expect(wrapper.text()).not.toContain('$60,000')
    expect(wrapper.text()).not.toContain('$30,000')
    for (const chart of wrapper.findAll('[data-test="donut"]')) {
      expect(chart.attributes('data-center')).toBe('****')
      expect(chart.attributes('data-value')).toBe('****')
    }
  })

  it('無資料時顯示兩類錯誤狀態，趨勢按鈕仍可切換區間', async () => {
    const trendMonths = setState(false)
    const wrapper = mountView()
    const twelveMonths = wrapper.findAll('button').find((button) => button.text() === '12 個月')

    expect(wrapper.text()).toContain('無法載入月報表')
    expect(wrapper.text()).toContain('無法載入趨勢資料')
    await twelveMonths?.trigger('click')
    await nextTick()
    expect(trendMonths.value).toBe(12)
  })

  it('切換金額遮罩時圖表的 formatter／options 會換新，圖表才會重繪', async () => {
    setState(true)
    const wrapper = mountView()
    const donut = wrapper.findComponent({ name: 'BaseDonutChart' })
    const trend = wrapper.findComponent({ name: 'BaseChart' })
    const centerBefore = donut.props('centerFormatter')
    const optionsBefore = trend.props('options')

    mocks.amountHidden.current!.value = !mocks.amountHidden.current!.value
    await nextTick()

    expect(donut.props('centerFormatter')).not.toBe(centerBefore)
    expect(trend.props('options')).not.toBe(optionsBefore)
    expect(donut.props('valueFormatter')).toBeDefined()
  })
})
