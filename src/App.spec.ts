import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it, vi } from 'vitest'

import App from './App.vue'

const ElConfigProviderStub = defineComponent({
  name: 'ElConfigProvider',
  props: {
    locale: {
      type: Object,
      required: true,
    },
  },
  setup(_, { slots }) {
    return () => h('main', { 'data-testid': 'config-provider' }, slots.default?.())
  },
})

describe('App', () => {
  it('以繁體中文 Element Plus provider 包住頂層 RouterView，開發模式輸出版本資訊', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const wrapper = mount(App, {
      global: {
        stubs: {
          ElConfigProvider: ElConfigProviderStub,
          RouterView: { template: '<div data-testid="router-view" />' },
        },
      },
    })

    expect(wrapper.get('[data-testid="config-provider"]').element).toBeInstanceOf(HTMLElement)
    expect(wrapper.get('[data-testid="router-view"]').element).toBeInstanceOf(HTMLElement)
    expect(wrapper.getComponent(ElConfigProviderStub).props('locale')).toMatchObject({
      name: 'zh-tw',
    })
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining('Kai Studio Web'),
      'color: #42b883; font-weight: bold;',
    )
    log.mockRestore()
  })
})
