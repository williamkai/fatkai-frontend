import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { COMMENT_PAGE_SIZE } from '../constants/comment'
import type { CommentRead } from '../types'
import { useNoteComments, type UseNoteCommentsReturn } from './useNoteComments'

const mocks = vi.hoisted(() => ({
  commentCreate: vi.fn(),
  commentDelete: vi.fn(),
  commentList: vi.fn(),
  commentMine: vi.fn(),
  commentUpdate: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  commentAPI: {
    list: mocks.commentList,
    mine: mocks.commentMine,
    create: mocks.commentCreate,
    update: mocks.commentUpdate,
    delete: mocks.commentDelete,
  },
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
    warning: mocks.warning,
  },
}))

/** 假 WebSocket：只記錄建立的實例並提供 triggerMessage 模擬伺服器推播，不真的連線 */
class MockWebSocket {
  static instances: MockWebSocket[] = []

  url: string
  onopen: (() => void) | null = null
  onmessage: ((event: MessageEvent<string>) => void) | null = null
  onerror: (() => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  closeCalls = 0

  constructor(url: string) {
    this.url = url
    MockWebSocket.instances.push(this)
  }

  send(): void {}

  close(): void {
    this.closeCalls += 1
  }

  triggerMessage(data: unknown): void {
    this.onmessage?.({ data: JSON.stringify(data) } as MessageEvent<string>)
  }
}

function createComment(overrides: Partial<CommentRead> = {}): CommentRead {
  return {
    id: 1,
    note_id: 10,
    parent_comment_id: null,
    is_anonymous: false,
    is_deleted: false,
    author_nickname: '訪客',
    content: '留言內容',
    created_at: '2026-08-01T00:00:00Z',
    updated_at: '2026-08-01T00:00:00Z',
    ...overrides,
  }
}

interface Mounted {
  state: UseNoteCommentsReturn
  unmount: () => void
}

function mountNoteComments(noteId = 10): Mounted {
  let captured: UseNoteCommentsReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useNoteComments(noteId)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useNoteComments did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useNoteComments', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
    // 未登入：fetchMyCommentIds 會提早 return，不需要另外 mock commentAPI.mine 的回應內容
    MockWebSocket.instances = []
    vi.stubGlobal('WebSocket', MockWebSocket)
  })

  it('comment_created 是目前最後一頁時，插入 threads 並更新 total', async () => {
    mocks.commentList.mockResolvedValue({
      result: true,
      data: { items: [], total: 0 },
    })
    const { state, unmount } = mountNoteComments()
    await flushPromises()
    expect(MockWebSocket.instances).toHaveLength(1)

    const created = createComment({ id: 100 })
    MockWebSocket.instances[0]!.triggerMessage({ event: 'comment_created', data: created })

    expect(state.threads.value).toHaveLength(1)
    expect(state.threads.value[0]).toEqual({ comment: created, replies: [] })
    expect(state.total.value).toBe(1)
    unmount()
  })

  it('dedup：comment_created 推播的留言若已存在（例如樂觀新增後的 fetchComments 已載入），不重複插入', async () => {
    const existing = createComment({ id: 200 })
    mocks.commentList.mockResolvedValue({
      result: true,
      data: { items: [{ comment: existing, replies: [] }], total: 1 },
    })
    const { state, unmount } = mountNoteComments()
    await flushPromises()
    expect(state.threads.value).toHaveLength(1)

    MockWebSocket.instances[0]!.triggerMessage({ event: 'comment_created', data: existing })

    expect(state.threads.value).toHaveLength(1)
    // 已存在的留言不會讓 total 額外累加
    expect(state.total.value).toBe(1)
    unmount()
  })

  it('comment_created 是回覆時，掛到目前頁面上對應的頂層留言下', async () => {
    const parent = createComment({ id: 300 })
    mocks.commentList.mockResolvedValue({
      result: true,
      data: { items: [{ comment: parent, replies: [] }], total: 1 },
    })
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    const reply = createComment({ id: 301, parent_comment_id: 300, content: '回覆內容' })
    MockWebSocket.instances[0]!.triggerMessage({ event: 'comment_created', data: reply })

    expect(state.threads.value[0]!.replies).toEqual([reply])
    // 回覆不影響頂層留言分頁的 total
    expect(state.total.value).toBe(1)
    unmount()
  })

  it('comment_created 不在目前最後一頁時，只累加 total 不插入畫面', async () => {
    // page 1 顯示 20 筆已滿，代表還有第 2 頁；目前停留在第 1 頁不是最後一頁
    const items = Array.from({ length: COMMENT_PAGE_SIZE }, (_, i) =>
      createComment({ id: i + 1 }),
    ).map((comment) => ({ comment, replies: [] }))
    mocks.commentList.mockResolvedValue({
      result: true,
      data: { items, total: COMMENT_PAGE_SIZE + 5 },
    })
    const { state, unmount } = mountNoteComments()
    await flushPromises()
    expect(state.page.value).toBe(1)

    const created = createComment({ id: 999 })
    MockWebSocket.instances[0]!.triggerMessage({ event: 'comment_created', data: created })

    expect(state.threads.value).toHaveLength(COMMENT_PAGE_SIZE)
    expect(state.total.value).toBe(COMMENT_PAGE_SIZE + 6)
    unmount()
  })

  it('stale-response 防護：較舊分頁的回應晚到時不會覆蓋較新分頁已顯示的內容', async () => {
    const page1Items = [{ comment: createComment({ id: 1 }), replies: [] }]
    const page2Items = [{ comment: createComment({ id: 2 }), replies: [] }]

    let resolvePage1: (value: unknown) => void = () => {}
    const page1Promise = new Promise((resolve) => {
      resolvePage1 = resolve
    })

    mocks.commentList
      .mockImplementationOnce(() => page1Promise) // 掛載時的初次 fetchComments（第 1 頁），故意延遲不 resolve
      .mockResolvedValueOnce({ result: true, data: { items: page2Items, total: 2 } }) // changePage(2)

    const { state, unmount } = mountNoteComments()
    await flushPromises() // 初次 fetchComments 已發出請求，卡在 page1Promise 尚未 resolve

    state.changePage(2)
    await flushPromises() // 第 2 頁請求立刻 resolve，畫面套用 page2Items

    expect(state.threads.value).toEqual(page2Items)
    expect(state.page.value).toBe(2)

    // 較舊的第 1 頁回應這時才姍姍來遲
    resolvePage1({ result: true, data: { items: page1Items, total: 2 } })
    await flushPromises()

    // 過期回應被丟棄，畫面仍停留在第 2 頁內容，不會被第 1 頁的舊資料蓋掉
    expect(state.threads.value).toEqual(page2Items)
    expect(state.page.value).toBe(2)
    unmount()
  })

  it('comment_updated／comment_deleted 推播會就地更新目前頁面已載入的留言內容', async () => {
    const original = createComment({ id: 400, content: '原始內容' })
    mocks.commentList.mockResolvedValue({
      result: true,
      data: { items: [{ comment: original, replies: [] }], total: 1 },
    })
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    MockWebSocket.instances[0]!.triggerMessage({
      event: 'comment_deleted',
      data: { id: 400, note_id: 10, content: null, is_deleted: true, updated_at: 'later' },
    })

    expect(state.threads.value[0]!.comment.is_deleted).toBe(true)
    expect(state.threads.value[0]!.comment.content).toBeNull()
    unmount()
  })
})
