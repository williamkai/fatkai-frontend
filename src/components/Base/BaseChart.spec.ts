import { mount } from '@vue/test-utils'
import type { ApexOptions, ApexYAxis } from 'apexcharts'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BaseChart from './BaseChart.vue'

const mocks = vi.hoisted(() => ({
  isDark: false,
}))

vi.mock('@/stores/theme', () => ({
  useThemeStore: () => mocks,
}))

vi.mock('vue3-apexcharts', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    default: defineComponent({
      name: 'VueApexCharts',
      props: {
        type: { type: String, required: true },
        height: { type: [String, Number], required: true },
        options: { type: Object, required: true },
        series: { type: Array, required: true },
      },
      setup() {
        return () => h('div', { 'data-test': 'apex-chart' })
      },
    }),
  }
})

interface TooltipWithFormatter {
  y?: {
    formatter?: (value: number | null) => string
  }
}

describe('BaseChart', () => {
  it('允許使用端提供文字摘要給螢幕閱讀器', () => {
    const wrapper = mount(BaseChart, {
      props: { series: [{ name: '收入', data: [1] }], ariaLabel: '收入一元' },
    })
    expect(wrapper.attributes('role')).toBe('img')
    expect(wrapper.attributes('aria-label')).toBe('收入一元')
  })

  beforeEach(() => {
    mocks.isDark = false
  })

  it('提供 line chart 預設、categories 與 null-safe tooltip', () => {
    const wrapper = mount(BaseChart, {
      props: {
        categories: ['一月', '二月'],
        series: [{ name: '收入', data: [100, 200] }],
      },
    })
    const apex = wrapper.findComponent({ name: 'VueApexCharts' })
    const options = apex.props('options') as ApexOptions
    const tooltip = options.tooltip as TooltipWithFormatter

    expect(apex.props()).toMatchObject({
      type: 'line',
      height: 350,
    })
    expect(options.theme?.mode).toBe('light')
    expect(options.xaxis?.categories).toEqual(['一月', '二月'])
    expect(tooltip.y?.formatter?.(null)).toBe('—')
    expect(tooltip.y?.formatter?.(123)).toBe('123')
  })

  it('incoming options 深度合併軸與樣式，暗色模式強制同步 title／legend／tooltip', () => {
    mocks.isDark = true
    const incoming: ApexOptions = {
      chart: {
        toolbar: { show: true },
      },
      xaxis: {
        labels: { style: { fontSize: '16px' } },
        title: { text: '日期' },
      },
      yaxis: [{ title: { text: '收入' } }, { opposite: true, title: { text: '支出' } }],
      tooltip: {
        style: { fontSize: '18px' },
      },
    }
    const wrapper = mount(BaseChart, {
      props: {
        type: 'area',
        height: 420,
        categories: ['一月'],
        series: [{ name: '收入', data: [100] }],
        options: incoming,
      },
    })
    const apex = wrapper.findComponent({ name: 'VueApexCharts' })
    const options = apex.props('options') as ApexOptions
    const yaxis = options.yaxis as ApexYAxis[]

    expect(options.theme?.mode).toBe('dark')
    expect(options.chart?.toolbar?.show).toBe(true)
    expect(options.xaxis?.labels?.style?.fontSize).toBe('16px')
    expect(options.xaxis?.title?.style?.color).toBe('#e4e4e7')
    expect(yaxis).toHaveLength(2)
    expect(yaxis[0]?.title?.style?.color).toBe('#e4e4e7')
    expect(yaxis[1]?.opposite).toBe(true)
    expect(options.legend?.labels?.colors).toBe('#e4e4e7')
    expect(options.tooltip?.theme).toBe('dark')
    expect(options.tooltip?.style?.fontSize).toBe('18px')
  })
})
