import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createChatMessage } from '../test/fixtures'
import ChatMessageItem from './ChatMessageItem.vue'

const ChatMessageInputStub = defineComponent({
  name: 'ChatMessageInput',
  props: {
    mode: String,
    initialContent: String,
    disabled: Boolean,
    onSubmit: { type: Function, required: true },
  },
  emits: ['cancel'],
  setup(props, { emit }) {
    return () =>
      h('div', [
        h(
          'button',
          {
            'data-test': 'send',
            onClick: () => (props.onSubmit as (content: string) => unknown)('編輯後的內容'),
          },
          'send',
        ),
        h('button', { 'data-test': 'cancel', onClick: () => emit('cancel') }, 'cancel'),
      ])
  },
})

const submitOk = vi.fn(async () => true)

function mountItem(
  props: Omit<InstanceType<typeof ChatMessageItem>['$props'], 'submitUpdate'> & {
    submitUpdate?: (content: string) => Promise<boolean>
  },
): ReturnType<typeof mount> {
  return mount(ChatMessageItem, {
    props: { submitUpdate: submitOk, ...props },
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

  it('點編輯進入編輯狀態並改用 ChatMessageInput；儲存成功才離開編輯狀態，取消則直接離開', async () => {
    const submitUpdate = vi.fn(async () => true)
    const wrapper = mountItem({
      message: createChatMessage(),
      isOwn: true,
      canEdit: true,
      submitUpdate,
    })

    await wrapper.get('button.hover\\:text-indigo-600').trigger('click')
    expect(wrapper.findComponent(ChatMessageInputStub).exists()).toBe(true)

    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(submitUpdate).toHaveBeenCalledWith('編輯後的內容')
    expect(wrapper.findComponent(ChatMessageInputStub).exists()).toBe(false)

    await wrapper.get('button.hover\\:text-indigo-600').trigger('click')
    await wrapper.get('[data-test="cancel"]').trigger('click')
    expect(wrapper.findComponent(ChatMessageInputStub).exists()).toBe(false)
  })

  it('S36：儲存被拒絕（例如超過可編輯時限）時保留編輯框與內容，不關閉', async () => {
    const submitUpdate = vi.fn(async () => false)
    const wrapper = mountItem({
      message: createChatMessage(),
      isOwn: true,
      canEdit: true,
      submitUpdate,
    })

    await wrapper.get('button.hover\\:text-indigo-600').trigger('click')
    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()

    expect(submitUpdate).toHaveBeenCalledTimes(1)
    expect(wrapper.findComponent(ChatMessageInputStub).exists()).toBe(true)
  })
})
