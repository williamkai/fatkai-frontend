import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/stores/auth'
import CommentSection from './CommentSection.vue'
import type { UseNoteCommentsReturn } from '../composables/useNoteComments'
import type { CommentRead, CommentThreadRead } from '../types'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  createComment: vi.fn(),
  deleteComment: vi.fn(),
  isMine: vi.fn(() => false),
  push: vi.fn(),
  updateComment: vi.fn(),
  useNoteComments: vi.fn(),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock('../composables/useNoteComments', () => ({
  useNoteComments: mocks.useNoteComments,
}))

function createComment(overrides: Partial<CommentRead> = {}): CommentRead {
  return {
    id: 1,
    note_id: 1,
    parent_comment_id: null,
    is_anonymous: false,
    is_deleted: false,
    author_uuid: 'user-public-uuid',
    author_nickname: '小明',
    content: '留言內容',
    created_at: '2026-08-01T00:00:00Z',
    updated_at: '2026-08-01T00:00:00Z',
    ...overrides,
  }
}

function createThread(commentOverrides: Partial<CommentRead> = {}): CommentThreadRead {
  return { comment: createComment(commentOverrides), replies: [] }
}

function buildReturn(overrides: Partial<UseNoteCommentsReturn> = {}): UseNoteCommentsReturn {
  return {
    isLoading: ref(false) as Ref<boolean>,
    isSubmitting: ref(false) as Ref<boolean>,
    threads: ref([]) as UseNoteCommentsReturn['threads'],
    total: ref(0) as Ref<number>,
    page: ref(1) as Ref<number>,
    fetchComments: vi.fn(),
    changePage: mocks.changePage,
    createComment: mocks.createComment,
    updateComment: mocks.updateComment,
    deleteComment: mocks.deleteComment,
    isMine: mocks.isMine,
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

const stubs = {
  BaseLoading: defineComponent({
    props: { active: Boolean },
    setup: (props) => () => h('div', { 'data-test': 'loading', 'data-active': props.active }),
  }),
  BaseEmptyState: defineComponent({
    props: { title: String },
    setup: (props) => () => h('div', { 'data-test': 'empty' }, props.title),
  }),
  BasePagination: defineComponent({
    props: { total: Number, pageSize: Number, currentPage: Number },
    emits: ['change'],
    setup:
      (props, { emit }) =>
      () =>
        h('button', {
          'data-test': 'pagination',
          onClick: () => emit('change', props.currentPage! + 1),
        }),
  }),
  CommentForm: defineComponent({
    props: { mode: String, onSubmit: Function, isSubmitting: Boolean },
    setup: (props) => () =>
      h('button', {
        'data-test': 'comment-form',
        onClick: () =>
          (props.onSubmit as (payload: unknown) => void)({ content: 'x', isAnonymous: false }),
      }),
  }),
  CommentThread: defineComponent({
    props: ['thread', 'isMine', 'isSubmitting', 'onUpdate', 'onReply'],
    emits: ['delete'],
    setup:
      (props, { emit }) =>
      () =>
        h('div', { 'data-test': 'thread' }, [
          h('button', {
            'data-test': 'delete',
            onClick: () => emit('delete', props.thread.comment.id),
          }),
          h('button', {
            'data-test': 'update',
            onClick: () =>
              (props.onUpdate as (id: number, content: string) => void)(
                props.thread.comment.id,
                '改過的內容',
              ),
          }),
          h('button', {
            'data-test': 'reply',
            onClick: () =>
              (props.onReply as (id: number, content: string, anon: boolean) => void)(
                props.thread.comment.id,
                '回覆內容',
                true,
              ),
          }),
        ]),
  }),
}

describe('CommentSection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
    mocks.useNoteComments.mockReturnValue(buildReturn())
  })

  it('載入中顯示 loading 狀態', () => {
    mocks.useNoteComments.mockReturnValue(buildReturn({ isLoading: ref(true) as Ref<boolean> }))
    const wrapper = mount(CommentSection, { props: { noteId: 1 }, global: { stubs } })

    expect(wrapper.find('[data-test="loading"]').attributes('data-active')).toBe('true')
  })

  it('沒有留言且非載入中時顯示空狀態', () => {
    const wrapper = mount(CommentSection, { props: { noteId: 1 }, global: { stubs } })

    expect(wrapper.find('[data-test="empty"]').exists()).toBe(true)
  })

  it('有留言時渲染每一筆 thread，不顯示空狀態', () => {
    mocks.useNoteComments.mockReturnValue(
      buildReturn({
        threads: ref([
          createThread({ id: 1 }),
          createThread({ id: 2 }),
        ]) as UseNoteCommentsReturn['threads'],
        total: ref(2) as Ref<number>,
      }),
    )
    const wrapper = mount(CommentSection, { props: { noteId: 1 }, global: { stubs } })

    expect(wrapper.findAll('[data-test="thread"]')).toHaveLength(2)
    expect(wrapper.find('[data-test="empty"]').exists()).toBe(false)
  })

  it('顯示留言總數', () => {
    mocks.useNoteComments.mockReturnValue(buildReturn({ total: ref(5) as Ref<number> }))
    const wrapper = mount(CommentSection, { props: { noteId: 1 }, global: { stubs } })

    expect(wrapper.text()).toContain('留言 (5)')
  })

  it('未登入時顯示登入提示而非留言表單，點擊導向登入頁', async () => {
    const wrapper = mount(CommentSection, { props: { noteId: 1 }, global: { stubs } })

    expect(wrapper.find('[data-test="comment-form"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('登入')
    await wrapper.find('button').trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({ name: 'Login' })
  })

  it('登入後顯示留言表單，送出時呼叫 createComment（無 parent_comment_id）', async () => {
    loginAsUser()
    const wrapper = mount(CommentSection, { props: { noteId: 1 }, global: { stubs } })

    await wrapper.find('[data-test="comment-form"]').trigger('click')

    expect(mocks.createComment).toHaveBeenCalledWith({ content: 'x', is_anonymous: false })
  })

  it('thread 觸發 delete 時呼叫 deleteComment', async () => {
    mocks.useNoteComments.mockReturnValue(
      buildReturn({
        threads: ref([createThread({ id: 7 })]) as UseNoteCommentsReturn['threads'],
        total: ref(1) as Ref<number>,
      }),
    )
    const wrapper = mount(CommentSection, { props: { noteId: 1 }, global: { stubs } })

    await wrapper.find('[data-test="delete"]').trigger('click')

    expect(mocks.deleteComment).toHaveBeenCalledWith(7)
  })

  it('分頁變更時呼叫 changePage', async () => {
    const wrapper = mount(CommentSection, { props: { noteId: 1 }, global: { stubs } })

    await wrapper.find('[data-test="pagination"]').trigger('click')

    expect(mocks.changePage).toHaveBeenCalledWith(2)
  })

  it('以 noteId prop 呼叫 useNoteComments', () => {
    mount(CommentSection, { props: { noteId: 42 }, global: { stubs } })

    expect(mocks.useNoteComments).toHaveBeenCalledWith(42)
  })

  it('thread 的 onUpdate 轉呼叫 updateComment，帶正確的 commentId 與 content', async () => {
    mocks.useNoteComments.mockReturnValue(
      buildReturn({
        threads: ref([createThread({ id: 8 })]) as UseNoteCommentsReturn['threads'],
        total: ref(1) as Ref<number>,
      }),
    )
    const wrapper = mount(CommentSection, { props: { noteId: 1 }, global: { stubs } })

    await wrapper.find('[data-test="update"]').trigger('click')

    expect(mocks.updateComment).toHaveBeenCalledWith(8, { content: '改過的內容' })
  })

  it('thread 的 onReply 轉呼叫 createComment，帶 parent_comment_id', async () => {
    mocks.useNoteComments.mockReturnValue(
      buildReturn({
        threads: ref([createThread({ id: 9 })]) as UseNoteCommentsReturn['threads'],
        total: ref(1) as Ref<number>,
      }),
    )
    const wrapper = mount(CommentSection, { props: { noteId: 1 }, global: { stubs } })

    await wrapper.find('[data-test="reply"]').trigger('click')

    expect(mocks.createComment).toHaveBeenCalledWith({
      content: '回覆內容',
      is_anonymous: true,
      parent_comment_id: 9,
    })
  })
})
