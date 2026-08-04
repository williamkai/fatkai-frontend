import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import HomePwaOffline from './HomePwaOffline.vue'

describe('HomePwaOffline', () => {
  it('顯示 PWA 離線與記帳理財本機模式說明', () => {
    const wrapper = mount(HomePwaOffline)

    expect(wrapper.text()).toContain('安裝成 App')
    expect(wrapper.text()).toContain('記帳理財')
  })
})
