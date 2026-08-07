import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  useRouteSeoSync: vi.fn(),
}))

vi.mock('@/core/seo/useRouteSeoSync', () => ({
  useRouteSeoSync: mocks.useRouteSeoSync,
}))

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
  beforeEach(() => {
    // useAppBootstrapSync() 會在掛載時讀 authStore.isLoggedIn（登入狀態轉換時補觸發同步檢查，
    // 見 core/offline/useAppBootstrapSync.ts），需要有活躍的 Pinia 才不會噴 getActivePinia() 錯誤。
    setActivePinia(createPinia())
    mocks.useRouteSeoSync.mockClear()
  })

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
    expect(mocks.useRouteSeoSync).toHaveBeenCalledTimes(1)
    log.mockRestore()
  })
})
