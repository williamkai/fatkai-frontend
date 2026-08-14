import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import FinancePageTabs from './FinancePageTabs.vue'

const BaseCardStub = defineComponent({
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

describe('FinancePageTabs', () => {
  it('顯示七個功能分頁及裝飾圖示', () => {
    const wrapper = mount(FinancePageTabs, {
      props: { modelValue: 'dashboard' },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
          FinanceAmountVisibilityToggle: true,
        },
      },
    })

    expect(wrapper.findAll('button')).toHaveLength(7)
    expect(wrapper.text()).toContain('儀表板')
    expect(wrapper.text()).toContain('收支分類')
    expect(wrapper.findAll('img').every((image) => image.attributes('alt') === '')).toBe(true)
  })

  it('點擊分頁送出 typed model update', async () => {
    const wrapper = mount(FinancePageTabs, {
      props: { modelValue: 'dashboard' },
      global: {
        stubs: {
          BaseCard: BaseCardStub,
          FinanceAmountVisibilityToggle: true,
        },
      },
    })
    const reportsButton = wrapper
      .findAll('button')
      .find((button) => button.text().includes('財務報表'))

    await reportsButton?.trigger('click')

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['reports'])
  })
})
