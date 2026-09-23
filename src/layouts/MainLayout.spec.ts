import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import MainLayout from './MainLayout.vue'

function marker(testId: string): ReturnType<typeof defineComponent> {
  return defineComponent({
    setup() {
      return () => h('div', { 'data-test': testId })
    },
  })
}

describe('MainLayout', () => {
  it('組合全站 Header、子頁內容、底部導覽與頁尾', () => {
    const wrapper = mount(MainLayout, {
      global: {
        stubs: {
          TheHeader: marker('site-header'),
          RouterView: marker('route-view'),
          BottomTabBar: marker('bottom-tab-bar'),
          TheFooter: marker('site-footer'),
        },
      },
    })

    for (const testId of ['site-header', 'route-view', 'bottom-tab-bar', 'site-footer']) {
      expect(wrapper.find(`[data-test="${testId}"]`).exists()).toBe(true)
    }
  })
})
