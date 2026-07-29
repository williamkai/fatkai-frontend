import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import AnalyticsSegmentedControl from '../AnalyticsSegmentedControl.vue'
import type { ExerciseTrendChartModel } from '../../types'
import WorkoutAnalyticsTrendCharts from './WorkoutAnalyticsTrendCharts.vue'

const BaseChartStub = defineComponent({
  name: 'BaseChart',
  props: {
    categories: { type: Array, default: () => [] },
    options: { type: Object, default: () => ({}) },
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

function createChart(overrides: Partial<ExerciseTrendChartModel> = {}): ExerciseTrendChartModel {
  return {
    partName: '胸',
    exerciseId: 7,
    exerciseName: '臥推',
    categories: ['2026-07-01', '2026-07-02'],
    series: [
      { name: '最大重量 (kg)', data: [80, 82.5] },
      { name: '總容量', data: [1800, 2000] },
    ],
    ...overrides,
  }
}

function mountCharts(chart: ExerciseTrendChartModel | null) {
  return mount(WorkoutAnalyticsTrendCharts, {
    props: {
      modelValue: 'both',
      chart,
      yAxisTitle: '重量 / 容量',
    },
    global: {
      components: { AnalyticsSegmentedControl },
      stubs: {
        BaseChart: BaseChartStub,
        BaseEmptyState: BaseEmptyStateStub,
      },
    },
  })
}

describe('WorkoutAnalyticsTrendCharts', () => {
  it('依 null、空 series、單一日期顯示不同 empty 原因', () => {
    expect(mountCharts(null).text()).toContain('尚無可呈現的圖表資料')
    expect(mountCharts(createChart({ series: [] })).text()).toContain('此模式下無可顯示序列')
    expect(mountCharts(createChart({ categories: ['2026-07-01'] })).text()).toContain(
      '資料點不足，暫時無法顯示趨勢圖',
    )
  })

  it('兩個日期渲染圖表與最新日期，模式按鈕更新 v-model', async () => {
    const wrapper = mountCharts(createChart())

    expect(wrapper.find('[data-test="chart"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('最新日期：2026-07-02，共 2 筆資料')

    await wrapper.findAll('button')[0]?.trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([['weight']])
  })
})
