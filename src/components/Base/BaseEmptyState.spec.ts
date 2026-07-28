import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BaseEmptyState from './BaseEmptyState.vue'

describe('BaseEmptyState', () => {
  it('顯示文字、emoji 與具 button type 的 action', async () => {
    const wrapper = mount(BaseEmptyState, {
      props: {
        title: '沒有資料',
        description: '請新增第一筆',
        icon: '📭',
        actionLabel: '立即新增',
        theme: 'orange',
      },
    })

    expect(wrapper.text()).toContain('📭')
    expect(wrapper.text()).toContain('請新增第一筆')
    const action = wrapper.get('button')
    expect(action.attributes('type')).toBe('button')
    expect(action.classes()).toContain('text-orange-600')
    await action.trigger('click')
    expect(wrapper.emitted('action')).toHaveLength(1)
  })

  it('圖片 icon 使用裝飾性空 alt，沒有 actionLabel 時不顯示按鈕', () => {
    const wrapper = mount(BaseEmptyState, {
      props: {
        title: '空資料',
        icon: '/empty.svg',
      },
    })

    expect(wrapper.get('img').attributes()).toMatchObject({
      src: '/empty.svg',
      alt: '',
    })
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
