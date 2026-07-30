import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import HubView from './HubView.vue'

describe('HubView', () => {
  it('渲染 HomeHub 作為功能入口（詳細邏輯見 HomeHub.spec.ts）', () => {
    const wrapper = mount(HubView, {
      global: { stubs: { HomeHub: true } },
    })

    expect(wrapper.findComponent({ name: 'HomeHub' }).exists()).toBe(true)
  })
})
