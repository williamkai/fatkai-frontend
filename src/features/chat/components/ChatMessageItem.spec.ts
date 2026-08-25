import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createChatMessage } from '../test/fixtures'
import ChatMessageItem from './ChatMessageItem.vue'

const ChatMessageInputStub = defineComponent({
  name: 'ChatMessageInput',
  props: { mode: String, initialContent: String, disabled: Boolean },
  emits: ['send', 'cancel'],
  setup(props, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'send', onClick: () => emit('send', '編輯後的內容') }, 'send'),
        h('button', { 'data-test': 'cancel', onClick: () => emit('cancel') }, 'cancel'),
      ])
  },
})

function mountItem(props: Record<string, unknown>): ReturnType<typeof mount> {
  return mount(ChatMessageItem, {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    props: props as any,
    global: { stubs: { ChatMessageInput: ChatMessageInputStub } },
  })
}

describe('ChatMessageItem', () => {
  it('自己發的訊息靠右對齊、不顯示暱稱；他人訊息靠左並顯示暱稱', () => {
    const own = mountItem({ message: createChatMessage(), isOwn: true })
    expect(own.get('.flex').classes()).toContain('justify-end')
    expect(own.text()).not.toContain('小明')

    const other = mountItem({ message: createChatMessage({ display_name: '小華' }), isOwn: false })
    expect(other.get('.flex').classes()).toContain('justify-start')
    expect(other.text()).toContain('小華')
  })

  it('display_name 為 null 時他人訊息顯示「匿名成員」', () => {
    const wrapper = mountItem({
      message: createChatMessage({ display_name: null }),
      isOwn: false,
    })
    expect(wrapper.text()).toContain('匿名成員')
  })

  it('updated_at 與 created_at 不同時顯示「已編輯」，相同則不顯示', () => {
    const edited = mountItem({
      message: createChatMessage({
        created_at: '2026-08-25T08:00:00Z',
        updated_at: '2026-08-25T08:05:00Z',
      }),
      isOwn: true,
    })
    expect(edited.text()).toContain('已編輯')

    const notEdited = mountItem({ message: createChatMessage(), isOwn: true })
    expect(notEdited.text()).not.toContain('已編輯')
  })

  it('已刪除訊息顯示替代文字，即使已編輯過也不顯示「已編輯」標記', () => {
    const wrapper = mountItem({
      message: createChatMessage({
        is_deleted: true,
        content: null,
        created_at: '2026-08-25T08:00:00Z',
        updated_at: '2026-08-25T08:05:00Z',
      }),
      isOwn: true,
    })
    expect(wrapper.text()).toContain('此訊息已刪除')
    expect(wrapper.text()).not.toContain('已編輯')
  })

  it('canEdit/canDelete 控制編輯與刪除鍵是否顯示，刪除鍵點擊會 emit delete', async () => {
    const both = mountItem({
      message: createChatMessage(),
      isOwn: true,
      canEdit: true,
      canDelete: true,
    })
    expect(both.text()).toContain('編輯')
    expect(both.text()).toContain('刪除')
    await both.get('button.hover\\:text-red-500').trigger('click')
    expect(both.emitted('delete')).toHaveLength(1)

    const neither = mountItem({ message: createChatMessage(), isOwn: true })
    expect(neither.text()).not.toContain('編輯')
    expect(neither.text()).not.toContain('刪除')
  })

  it('點編輯進入編輯狀態並改用 ChatMessageInput；送出後呼叫 update 並離開編輯狀態，取消則直接離開', async () => {
    const wrapper = mountItem({ message: createChatMessage(), isOwn: true, canEdit: true })

    await wrapper.get('button.hover\\:text-indigo-600').trigger('click')
    expect(wrapper.findComponent(ChatMessageInputStub).exists()).toBe(true)

    await wrapper.get('[data-test="send"]').trigger('click')
    expect(wrapper.emitted('update')?.[0]).toEqual(['編輯後的內容'])
    expect(wrapper.findComponent(ChatMessageInputStub).exists()).toBe(false)

    await wrapper.get('button.hover\\:text-indigo-600').trigger('click')
    await wrapper.get('[data-test="cancel"]').trigger('click')
    expect(wrapper.findComponent(ChatMessageInputStub).exists()).toBe(false)
  })
})
