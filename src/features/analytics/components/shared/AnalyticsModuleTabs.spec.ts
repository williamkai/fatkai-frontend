import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import AnalyticsSegmentedControl from '../AnalyticsSegmentedControl.vue'
import AnalyticsModuleTabs from './AnalyticsModuleTabs.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

describe('AnalyticsModuleTabs', () => {
  it('只有 enabled tab 可切換，disabled 使用原生按鈕語意', async () => {
    const wrapper = mount(AnalyticsModuleTabs, {
      props: {
        modelValue: 'workout',
        tabs: [
          { key: 'workout', label: '健身分析', enabled: true },
          { key: 'diet', label: '飲食分析', enabled: true },
          { key: 'insights', label: '綜合分析', enabled: false },
        ],
      },
      global: {
        components: { AnalyticsSegmentedControl },
        stubs: {
          BaseCard: BaseCardStub,
        },
      },
    })
    const buttons = wrapper.findAll('button')

    expect(buttons[0]?.attributes('type')).toBe('button')
    expect(buttons[0]?.classes()).toContain('bg-indigo-600')
    expect(buttons[2]?.attributes('disabled')).toBeDefined()

    await buttons[1]?.trigger('click')
    await buttons[2]?.trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([['diet']])
  })
})
