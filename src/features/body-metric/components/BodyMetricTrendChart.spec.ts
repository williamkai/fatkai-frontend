import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createBodyMetric } from '../test/fixtures'
import BodyMetricTrendChart from './BodyMetricTrendChart.vue'

const BaseChartStub = defineComponent({
  name: 'BaseChart',
  props: {
    categories: { type: Array, required: true },
    options: { type: Object, required: true },
    series: { type: Array, required: true },
  },
  setup(props) {
    return () =>
      h('div', {
        'data-categories': JSON.stringify(props.categories),
        'data-series': JSON.stringify(props.series),
        'data-test': 'chart',
      })
  },
})

describe('BodyMetricTrendChart', () => {
  it('按日期排序 categories，並建立體重與可空體脂 series', () => {
    const wrapper = mount(BodyMetricTrendChart, {
      props: {
        dateRange: { end: '2026-07-31', start: '2026-07-01' },
        items: [
          createBodyMetric({ body_fat: null, id: 2, record_date: '2026-07-25', weight: 71 }),
          createBodyMetric({ body_fat: 20, id: 1, record_date: '2026-07-20', weight: 70 }),
        ],
      },
      global: {
        stubs: { BaseChart: BaseChartStub },
      },
    })

    expect(wrapper.text()).toContain('2026-07-01 ~ 2026-07-31')
    expect(wrapper.get('[data-test="chart"]').attributes('data-categories')).toBe('["7/20","7/25"]')
    expect(wrapper.get('[data-test="chart"]').attributes('data-series')).toContain('"data":[70,71]')
    expect(wrapper.get('[data-test="chart"]').attributes('data-series')).toContain(
      '"data":[20,null]',
    )
  })

  it('以資料極值加 padding 設定雙 Y 軸，空資料使用安全預設', () => {
    const withData = mount(BodyMetricTrendChart, {
      props: {
        dateRange: { end: '2026-07-31', start: '2026-07-01' },
        items: [
          createBodyMetric({ body_fat: 20, weight: 70 }),
          createBodyMetric({ body_fat: 25, id: 2, weight: 80 }),
        ],
      },
      global: { stubs: { BaseChart: BaseChartStub } },
    })
    const options = withData.getComponent(BaseChartStub).props('options') as {
      yaxis: Array<{ max: number; min: number }>
    }
    expect(options.yaxis[0]).toMatchObject({ max: 85, min: 65 })
    expect(options.yaxis[1]).toMatchObject({ max: 27, min: 18 })

    const empty = mount(BodyMetricTrendChart, {
      props: {
        dateRange: { end: '', start: '' },
        items: [],
      },
      global: { stubs: { BaseChart: BaseChartStub } },
    })
    const emptyOptions = empty.getComponent(BaseChartStub).props('options') as {
      yaxis: Array<{ max: number; min: number }>
    }
    expect(emptyOptions.yaxis[0]).toMatchObject({ max: 100, min: 0 })
    expect(emptyOptions.yaxis[1]).toMatchObject({ max: 100, min: 0 })
  })
})
