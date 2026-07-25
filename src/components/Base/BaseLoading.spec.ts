import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BaseLoading from './BaseLoading.vue'

describe('BaseLoading', () => {
  it('inactive 不渲染 status，active 使用 live region 與指定文字／主題', async () => {
    const wrapper = mount(BaseLoading, {
      props: {
        active: false,
        text: '同步資料中',
        theme: 'blue',
      },
      global: {
        stubs: {
          Transition: false,
        },
      },
    })

    expect(wrapper.find('[role="status"]').exists()).toBe(false)
    await wrapper.setProps({ active: true })

    const status = wrapper.get('[role="status"]')
    expect(status.attributes()).toMatchObject({
      'aria-live': 'polite',
      'aria-busy': 'true',
    })
    expect(status.text()).toContain('同步資料中')
    expect(status.find('.border-blue-600').exists()).toBe(true)
  })
})
