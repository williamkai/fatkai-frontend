import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/stores/auth'
import { ElButtonStub, ElCheckboxStub, ElInputStub } from '../test/componentStubs'
import CommentThread from './CommentThread.vue'
import type { CommentRead, CommentThreadRead } from '../types'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mocks.push }),
}))

function createComment(overrides: Partial<CommentRead> = {}): CommentRead {
  return {
    id: 1,
    note_id: 10,
    parent_comment_id: null,
    is_anonymous: false,
    is_deleted: false,
    author_uuid: 'user-public-uuid',
    author_nickname: '小明',
    content: '頂層留言',
    created_at: '2026-08-01T00:00:00Z',
    updated_at: '2026-08-01T00:00:00Z',
    ...overrides,
  }
}

function createThread(overrides: Partial<CommentThreadRead> = {}): CommentThreadRead {
  return {
    comment: createComment(),
    replies: [],
    ...overrides,
  }
}

function loginAsUser(): void {
  useAuthStore().loginSuccess({
    user: {
      id: 1,
      user_uuid: 'u-1',
      username: 'demo',
      role_name: 'user',
      nickname: null,
      gender: 'M',
      active_modules: [],
    },
  } as never)
}

function mountThread(overrides: {
  thread?: CommentThreadRead
  isMine?: (commentId: number) => boolean
  onReply?: (parentCommentId: number, content: string, isAnonymous: boolean) => Promise<boolean>
  onUpdate?: (commentId: number, content: string) => Promise<boolean>
}) {
  return mount(CommentThread, {
    props: {
      thread: overrides.thread ?? createThread(),
      isMine: overrides.isMine ?? (() => false),
      onUpdate: overrides.onUpdate ?? vi.fn().mockResolvedValue(true),
      onReply: overrides.onReply ?? vi.fn().mockResolvedValue(true),
    },
    global: {
      stubs: {
        ElInput: ElInputStub,
        ElCheckbox: ElCheckboxStub,
        ElButton: ElButtonStub,
      },
    },
  })
}

describe('CommentThread', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
  })

  it('渲染頂層留言與其所有回覆', () => {
    const wrapper = mountThread({
      thread: createThread({
        replies: [
          createComment({ id: 2, content: '回覆一' }),
          createComment({ id: 3, content: '回覆二' }),
        ],
      }),
    })

    expect(wrapper.text()).toContain('頂層留言')
    expect(wrapper.text()).toContain('回覆一')
    expect(wrapper.text()).toContain('回覆二')
  })

  it('已刪除的頂層留言不顯示回覆區塊（登入或未登入的回覆按鈕/連結）', () => {
    const wrapper = mountThread({
      thread: createThread({ comment: createComment({ is_deleted: true, content: null }) }),
    })

    expect(wrapper.text()).not.toContain('回覆')
    expect(wrapper.text()).not.toContain('登入後即可回覆')
  })

  it('未登入時顯示「登入後即可回覆」，點擊導向登入頁', async () => {
    const wrapper = mountThread({})

    expect(wrapper.text()).toContain('登入後即可回覆')
    await wrapper.find('button').trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({ name: 'Login' })
  })

  it('登入後顯示「回覆」按鈕，點擊後展開回覆表單', async () => {
    loginAsUser()
    const wrapper = mountThread({})

    const replyButton = wrapper.findAll('button').find((btn) => btn.text() === '回覆')
    expect(replyButton).toBeDefined()
    await replyButton?.trigger('click')

    expect(wrapper.find('textarea').exists()).toBe(true)
  })

  it('取消回覆表單後收合，回到「回覆」按鈕', async () => {
    loginAsUser()
    const wrapper = mountThread({})
    await wrapper
      .findAll('button')
      .find((btn) => btn.text() === '回覆')
      ?.trigger('click')

    await wrapper
      .findAll('button')
      .find((btn) => btn.text() === '取消')
      ?.trigger('click')

    expect(wrapper.find('textarea').exists()).toBe(false)
  })

  it('送出回覆成功時呼叫 onReply 並帶正確的 parentCommentId，成功後收合表單', async () => {
    loginAsUser()
    const onReply = vi.fn().mockResolvedValue(true)
    const wrapper = mountThread({
      thread: createThread({ comment: createComment({ id: 42 }) }),
      onReply,
    })
    await wrapper
      .findAll('button')
      .find((btn) => btn.text() === '回覆')
      ?.trigger('click')

    await wrapper.find('textarea').setValue('這是回覆內容')
    await wrapper
      .findAll('button')
      .find((btn) => btn.text() === '送出')
      ?.trigger('click')
    await wrapper.vm.$nextTick()

    expect(onReply).toHaveBeenCalledWith(42, '這是回覆內容', false)
    expect(wrapper.find('textarea').exists()).toBe(false)
  })

  it('送出回覆失敗時停留在展開狀態', async () => {
    loginAsUser()
    const onReply = vi.fn().mockResolvedValue(false)
    const wrapper = mountThread({ onReply })
    await wrapper
      .findAll('button')
      .find((btn) => btn.text() === '回覆')
      ?.trigger('click')

    await wrapper.find('textarea').setValue('這是回覆內容')
    await wrapper
      .findAll('button')
      .find((btn) => btn.text() === '送出')
      ?.trigger('click')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('textarea').exists()).toBe(true)
  })

  it('頂層留言與回覆各自的 onUpdate 綁定正確的 commentId', async () => {
    const onUpdate = vi.fn().mockResolvedValue(true)
    const wrapper = mountThread({
      thread: createThread({
        comment: createComment({ id: 10 }),
        replies: [createComment({ id: 11, content: '回覆內容' })],
      }),
      isMine: () => true,
      onUpdate,
    })

    const editButtons = wrapper.findAll('button').filter((btn) => btn.text() === '編輯')
    expect(editButtons).toHaveLength(2)

    await editButtons[1]!.trigger('click')
    const textareas = wrapper.findAll('textarea')
    await textareas[textareas.length - 1]!.setValue('改過的回覆')
    const saveButtons = wrapper.findAll('button').filter((btn) => btn.text() === '儲存')
    await saveButtons[saveButtons.length - 1]!.trigger('click')
    await wrapper.vm.$nextTick()

    expect(onUpdate).toHaveBeenCalledWith(11, '改過的回覆')
  })

  it('頂層留言與回覆各自的 delete 都會轉發正確的 commentId', async () => {
    const wrapper = mountThread({
      thread: createThread({
        comment: createComment({ id: 20 }),
        replies: [createComment({ id: 21 })],
      }),
      isMine: () => true,
    })

    const deleteButtons = wrapper.findAll('button').filter((btn) => btn.text() === '刪除')
    expect(deleteButtons).toHaveLength(2)

    await deleteButtons[1]!.trigger('click')

    expect(wrapper.emitted('delete')).toEqual([[21]])
  })

  it('沒有回覆時不渲染回覆列表區塊', () => {
    const wrapper = mountThread({ thread: createThread({ replies: [] }) })

    expect(wrapper.findAll('.ml-11.mt-4')).toHaveLength(0)
  })
})
