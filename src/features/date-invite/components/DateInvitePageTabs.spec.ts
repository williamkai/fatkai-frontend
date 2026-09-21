import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import DateInvitePageTabs from './DateInvitePageTabs.vue'

describe('DateInvitePageTabs', () => {
  it('顯示兩個分頁按鈕', () => {
    const wrapper = mount(DateInvitePageTabs, { props: { modelValue: 'invites' } })

    const buttons = wrapper.findAll('button')
    expect(buttons).toHaveLength(2)
    expect(buttons[0]?.text()).toBe('約會邀請')
    expect(buttons[1]?.text()).toBe('地點庫')
  })

  it('點擊分頁按鈕時觸發 update:modelValue', async () => {
    const wrapper = mount(DateInvitePageTabs, { props: { modelValue: 'invites' } })

    await wrapper.findAll('button')[1]?.trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([['locations']])
  })
})
