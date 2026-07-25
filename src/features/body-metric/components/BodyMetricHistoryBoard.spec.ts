import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createBodyMetric } from '../test/fixtures'
import BodyMetricHistoryBoard from './BodyMetricHistoryBoard.vue'

const ToolbarStub = defineComponent({
  name: 'BodyMetricChartToolbar',
  emits: {
    rangeChange: (range: { start: string; end: string }): boolean => Boolean(range.start),
  },
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-test': 'range',
        onClick: () => emit('rangeChange', { end: '2026-07-31', start: '2026-07-01' }),
      })
  },
})

const HistoryListStub = defineComponent({
  name: 'BodyMetricHistoryList',
  props: { items: { type: Array, required: true } },
  emits: {
    delete: (item: object): boolean => Boolean(item),
    edit: (item: object): boolean => Boolean(item),
  },
  setup(props, { emit }) {
    const item = props.items[0] as ReturnType<typeof createBodyMetric>
    return () =>
      h('div', [
        h('button', { 'data-test': 'edit', onClick: () => emit('edit', item) }),
        h('button', { 'data-test': 'delete', onClick: () => emit('delete', item) }),
      ])
  },
})

const BaseEmptyStateStub = defineComponent({
  name: 'BaseEmptyState',
  emits: { action: (): boolean => true },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'empty-action', onClick: () => emit('action') })
  },
})

describe('BodyMetricHistoryBoard', () => {
  it('空狀態可建立第一筆並轉送日期範圍', async () => {
    const wrapper = mount(BodyMetricHistoryBoard, {
      props: {
        currentChartRange: { end: '2026-07-31', start: '2026-07-01' },
        items: [],
        loading: false,
      },
      global: {
        stubs: {
          BaseEmptyState: BaseEmptyStateStub,
          BodyMetricChartToolbar: ToolbarStub,
        },
      },
    })

    await wrapper.get('[data-test="range"]').trigger('click')
    await wrapper.get('[data-test="empty-action"]').trigger('click')
    expect(wrapper.emitted('range-change')?.[0]).toEqual([
      { end: '2026-07-31', start: '2026-07-01' },
    ])
    expect(wrapper.emitted('create')).toHaveLength(1)
  })

  it('資料列表轉送 edit 與數字 delete id，並顯示 partial warning', async () => {
    const item = createBodyMetric()
    const wrapper = mount(BodyMetricHistoryBoard, {
      props: {
        currentChartRange: { end: '2026-07-31', start: '2026-07-01' },
        isRangeIncomplete: true,
        items: [item],
        loading: false,
      },
      global: {
        stubs: {
          BodyMetricChartToolbar: ToolbarStub,
          BodyMetricHistoryList: HistoryListStub,
          BodyMetricTrendChart: true,
        },
      },
    })

    expect(wrapper.text()).toContain('僅顯示部分紀錄')
    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')
    expect(wrapper.emitted('edit')?.[0]).toEqual([item])
    expect(wrapper.emitted('delete')?.[0]).toEqual([1])
  })

  it('loading 時不渲染 empty 或歷史資料', () => {
    const wrapper = mount(BodyMetricHistoryBoard, {
      props: {
        currentChartRange: { end: '', start: '' },
        items: [],
        loading: true,
      },
      global: {
        stubs: {
          BaseEmptyState: BaseEmptyStateStub,
          BodyMetricChartToolbar: ToolbarStub,
        },
      },
    })

    expect(wrapper.find('.animate-spin').exists()).toBe(true)
    expect(wrapper.find('[data-test="empty-action"]').exists()).toBe(false)
  })
})
