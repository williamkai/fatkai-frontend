import { mount } from '@vue/test-utils'
import type { ApexOptions } from 'apexcharts'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BaseDonutChart from './BaseDonutChart.vue'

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
        height: { type: Number, required: true },
        options: { type: Object, required: true },
        series: { type: Array, required: true },
      },
      setup() {
        return () => h('div', { 'data-test': 'apex-donut' })
      },
    }),
  }
})

interface DonutFormatters {
  plotOptions?: {
    pie?: {
      donut?: {
        labels?: {
          value?: { fontSize?: string }
          total?: {
            label?: string
            formatter?: () => string
          }
        }
      }
    }
  }
  tooltip?: {
    y?: {
      formatter?: (value: number) => string
    }
  }
}

describe('BaseDonutChart', () => {
  it('允許使用端提供文字摘要給螢幕閱讀器', () => {
    const wrapper = mount(BaseDonutChart, {
      props: { series: [1], labels: ['收入'], ariaLabel: '收入一元' },
    })
    expect(wrapper.attributes('role')).toBe('img')
    expect(wrapper.attributes('aria-label')).toBe('收入一元')
  })

  beforeEach(() => {
    mocks.isDark = false
  })

  it('預設加總中心值，tooltip 只顯示四捨五入數字（單位由呼叫端決定）', () => {
    const wrapper = mount(BaseDonutChart, {
      props: {
        series: [100.4, 200.4],
        labels: ['早餐', '午餐'],
      },
    })
    const apex = wrapper.findComponent({ name: 'VueApexCharts' })
    const options = apex.props('options') as ApexOptions & DonutFormatters
    const total = options.plotOptions?.pie?.donut?.labels?.total

    expect(apex.props()).toMatchObject({
      type: 'donut',
      height: 260,
    })
    expect(options.theme?.mode).toBe('light')
    expect(options.labels).toEqual(['早餐', '午餐'])
    expect(total?.label).toBe('總計')
    expect(total?.formatter?.()).toBe('301')
    expect(options.tooltip?.y?.formatter?.(123.6)).toBe('124')
  })

  it('consumer 可覆寫中心與 tooltip 格式，暗色與字級同步', () => {
    mocks.isDark = true
    const wrapper = mount(BaseDonutChart, {
      props: {
        series: [1200, 800],
        labels: ['房租', '飲食'],
        colors: ['#111111', '#222222'],
        centerLabel: '支出',
        centerFormatter: () => '$2,000',
        valueFormatter: (value: number): string => `$${value.toLocaleString()}`,
        fontSize: '11px',
        height: 240,
      },
    })
    const apex = wrapper.findComponent({ name: 'VueApexCharts' })
    const options = apex.props('options') as ApexOptions & DonutFormatters
    const labels = options.plotOptions?.pie?.donut?.labels

    expect(options.theme?.mode).toBe('dark')
    expect(options.legend?.labels?.colors).toBe('#e4e4e7')
    expect(labels?.total?.label).toBe('支出')
    expect(labels?.total?.formatter?.()).toBe('$2,000')
    expect(labels?.value?.fontSize).toBe('14px')
    expect(options.tooltip?.y?.formatter?.(1200)).toBe('$1,200')
  })
})
