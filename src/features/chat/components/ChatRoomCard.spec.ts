import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createChatRoomListItem } from '../test/fixtures'
import ChatRoomCard from './ChatRoomCard.vue'

describe('ChatRoomCard', () => {
  it('公開房間顯示「公開」標籤與房名/人數，滑鼠及鍵盤皆可觸發 click', async () => {
    const wrapper = mount(ChatRoomCard, {
      props: {
        room: createChatRoomListItem({ name: '公開閒聊室', online_count: 5, member_count: 20 }),
      },
      global: { stubs: { ElIcon: true, 'i-ep-lock': true } },
    })

    expect(wrapper.text()).toContain('公開閒聊室')
    expect(wrapper.text()).toContain('公開')
    expect(wrapper.text()).toContain('5 人在線')
    expect(wrapper.text()).toContain('累計 20 位成員')
    expect(wrapper.get('[role="button"]').attributes('aria-label')).toBe('進入聊天室：公開閒聊室')

    const card = wrapper.get('[role="button"]')
    await card.trigger('click')
    await card.trigger('keydown.enter')
    await card.trigger('keydown.space')
    expect(wrapper.emitted('click')).toHaveLength(3)
  })

  it('非公開房間顯示「需密碼」標籤而非「公開」', () => {
    const wrapper = mount(ChatRoomCard, {
      props: { room: createChatRoomListItem({ is_public: false }) },
      global: { stubs: { ElIcon: true, 'i-ep-lock': true } },
    })

    expect(wrapper.text()).toContain('需密碼')
    expect(wrapper.text()).not.toContain('公開')
  })
})
