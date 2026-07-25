import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BaseCard from './BaseCard.vue'

describe('BaseCard', () => {
  it('預設有 padding、hover 效果並渲染 slot', () => {
    const wrapper = mount(BaseCard, {
      slots: {
        default: '<p>卡片內容</p>',
      },
    })

    expect(wrapper.text()).toBe('卡片內容')
    expect(wrapper.classes()).toContain('p-6')
    expect(wrapper.classes()).toContain('hover:shadow-xl')
  })

  it('可關閉 hover 並使用 noPadding', () => {
    const wrapper = mount(BaseCard, {
      props: {
        hoverable: false,
        noPadding: true,
      },
    })

    expect(wrapper.classes()).toContain('p-0')
    expect(wrapper.classes()).not.toContain('p-6')
    expect(wrapper.classes()).not.toContain('hover:shadow-xl')
  })
})
