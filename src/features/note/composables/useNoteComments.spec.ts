import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useAuthStore } from '@/stores/auth'

import { COMMENT_PAGE_SIZE } from '../constants/comment'
import type { CommentEvent, CommentRead } from '../types'
import { useNoteComments, type UseNoteCommentsReturn } from './useNoteComments'

const mocks = vi.hoisted(() => ({
  commentCreate: vi.fn(),
  commentDelete: vi.fn(),
  commentList: vi.fn(),
  commentMine: vi.fn(),
  commentUpdate: vi.fn(),
  confirmAndDelete: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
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
    info: mocks.info,
    success: mocks.success,
    warning: mocks.warning,
  },
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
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
    author_uuid: 'user-public-uuid',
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
    mocks.confirmAndDelete.mockImplementation(
      async (run: () => Promise<boolean | void>, options) => {
        const result = await run()
        const success = result !== false
        if (success) await options?.afterSuccess?.()
        return success
      },
    )
  })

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

  it('H-001：筆記被轉私人／下架／刪除，後端以 1008 關閉連線：提示已不再公開並停止即時更新', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    const { unmount } = mountNoteComments()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!

    socket.onclose?.({ code: 1008 } as CloseEvent)

    expect(mocks.info).toHaveBeenCalledWith('此筆記已不再公開')
    // 連線已被伺服器關閉，之後收到訊息（理論上不會有）不再更新畫面
    expect(socket.onmessage).toBeNull()
    unmount()
  })

  it('H-001：其他關閉碼（例如正常關閉）不提示', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    const { unmount } = mountNoteComments()
    await flushPromises()

    MockWebSocket.instances[0]!.onclose?.({ code: 1000 } as CloseEvent)

    expect(mocks.info).not.toHaveBeenCalled()
    unmount()
  })

  it('H-001：元件卸載主動關閉連線時不提示（先拆掉 onclose）', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    const { unmount } = mountNoteComments()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!

    unmount()

    expect(socket.onclose).toBeNull()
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

  it('L-090：等待 REST snapshot 期間收到即時事件，過期 snapshot 不套用並重抓，不會把事件造成的變更蓋回舊狀態', async () => {
    const staleSnapshot = [{ comment: createComment({ id: 1, content: '舊內容' }), replies: [] }]
    const freshSnapshot = [{ comment: createComment({ id: 1, content: '新內容' }), replies: [] }]
    let resolveStale: (value: unknown) => void = () => {}
    mocks.commentList
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveStale = resolve
          }),
      )
      .mockResolvedValueOnce({ result: true, data: { items: freshSnapshot, total: 1 } })
    const { state, unmount } = mountNoteComments()
    await flushPromises() // 初次 fetchComments 已送出，snapshot 尚未回來

    MockWebSocket.instances[0]!.triggerMessage({
      event: 'comment_updated',
      data: {
        id: 1,
        note_id: 10,
        content: '新內容',
        is_deleted: false,
        updated_at: '2026-08-02T00:00:00Z',
      },
    })
    resolveStale({ result: true, data: { items: staleSnapshot, total: 1 } })
    await flushPromises()

    expect(mocks.commentList).toHaveBeenCalledTimes(2)
    expect(state.threads.value[0]?.comment.content).toBe('新內容')
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it('L-090：即時事件持續打斷 snapshot 時，重抓次數有上限，之後接受當次結果', async () => {
    const snapshot = [{ comment: createComment({ id: 1 }), replies: [] }]
    mocks.commentList.mockResolvedValueOnce({ result: true, data: { items: [], total: 0 } })
    const { state, unmount } = mountNoteComments()
    await flushPromises() // 掛載時的初次 fetch 與 socket 建立完成
    mocks.commentList.mockClear()
    mocks.commentList.mockImplementation(async () => {
      MockWebSocket.instances[0]!.triggerMessage({
        event: 'comment_updated',
        data: {
          id: 99,
          note_id: 10,
          content: 'x',
          is_deleted: false,
          updated_at: '2026-08-02T00:00:00Z',
        },
      })
      return { result: true, data: { items: snapshot, total: 1 } }
    })

    await state.fetchComments()

    expect(mocks.commentList).toHaveBeenCalledTimes(4) // 1 次初抓 + 3 次重抓
    expect(state.threads.value).toEqual(snapshot)
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it.each([false, true])(
    '一般／匿名留言的完整 create／update 與 delete patch 都能套用（匿名=%s）',
    async (anonymous) => {
      mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
      const { state, unmount } = mountNoteComments()
      await flushPromises()
      const comment = createComment({
        is_anonymous: anonymous,
        author_uuid: anonymous ? null : 'user-public-uuid',
        author_nickname: anonymous ? null : '訪客',
      })
      const events: CommentEvent[] = [
        { event: 'comment_created', data: comment },
        {
          event: 'comment_updated',
          data: { ...comment, content: '更新內容', updated_at: 'later' },
        },
        {
          event: 'comment_deleted',
          data: { id: 1, note_id: 10, content: null, is_deleted: true, updated_at: 'latest' },
        },
      ]
      const socket = MockWebSocket.instances[0]!
      socket.triggerMessage(events[0])
      expect(state.threads.value[0]?.comment.author_uuid).toBe(comment.author_uuid)
      socket.triggerMessage(events[1])
      expect(state.threads.value[0]?.comment.content).toBe('更新內容')
      socket.triggerMessage(events[2])
      expect(state.threads.value[0]?.comment).toEqual({
        ...comment,
        content: null,
        is_deleted: true,
        updated_at: 'latest',
      })
      unmount()
    },
  )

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

  it('comment_updated 推播針對「回覆」時，就地更新該回覆而非頂層留言', async () => {
    const parent = createComment({ id: 500 })
    const reply = createComment({ id: 501, parent_comment_id: 500, content: '原始回覆' })
    mocks.commentList.mockResolvedValue({
      result: true,
      data: { items: [{ comment: parent, replies: [reply] }], total: 1 },
    })
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    MockWebSocket.instances[0]!.triggerMessage({
      event: 'comment_updated',
      data: {
        id: 501,
        note_id: 10,
        content: '修改後的回覆',
        is_deleted: false,
        updated_at: 'later',
      },
    })

    expect(state.threads.value[0]!.replies[0]!.content).toBe('修改後的回覆')
    expect(state.threads.value[0]!.comment.content).toBe('留言內容')
    unmount()
  })

  it('comment_updated 推播針對不在目前頁面的留言時安靜忽略，不拋錯', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    expect(() =>
      MockWebSocket.instances[0]!.triggerMessage({
        event: 'comment_updated',
        data: { id: 999, note_id: 10, content: 'x', is_deleted: false, updated_at: 'later' },
      }),
    ).not.toThrow()
    expect(state.threads.value).toHaveLength(0)
    unmount()
  })

  it('comment_created 推播為回覆但父留言不在目前頁面時，安靜忽略不插入', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    const reply = createComment({ id: 601, parent_comment_id: 999, content: '孤兒回覆' })
    MockWebSocket.instances[0]!.triggerMessage({ event: 'comment_created', data: reply })

    expect(state.threads.value).toHaveLength(0)
    unmount()
  })

  it('收到無法解析的即時訊息時安靜忽略，不拋錯', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    const { unmount } = mountNoteComments()
    await flushPromises()

    expect(() =>
      MockWebSocket.instances[0]!.onmessage?.({ data: '不是合法 JSON' } as MessageEvent<string>),
    ).not.toThrow()
    unmount()
  })

  it('WebSocket 連線錯誤時安靜降級，不影響既有狀態', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    const { unmount } = mountNoteComments()
    await flushPromises()

    expect(() => MockWebSocket.instances[0]!.onerror?.()).not.toThrow()
    unmount()
  })

  it('卸載時關閉 WebSocket 連線', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    const { unmount } = mountNoteComments()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!

    unmount()

    expect(socket.closeCalls).toBe(1)
  })

  it('changePage 更新 page 並重新載入留言', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    state.changePage(3)
    await flushPromises()

    expect(state.page.value).toBe(3)
    expect(mocks.commentList).toHaveBeenLastCalledWith(10, { page: 3, per_page: COMMENT_PAGE_SIZE })
    unmount()
  })

  it('createComment 成功建立頂層留言時跳到最後一頁並重新載入', async () => {
    mocks.commentList.mockResolvedValue({
      result: true,
      data: { items: [], total: COMMENT_PAGE_SIZE + 1 },
    })
    mocks.commentCreate.mockResolvedValue({ result: true })
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    const ok = await state.createComment({ content: '新留言', is_anonymous: false })

    expect(ok).toBe(true)
    expect(mocks.success).toHaveBeenCalledWith('留言成功')
    expect(state.page.value).toBe(Math.ceil((COMMENT_PAGE_SIZE + 2) / COMMENT_PAGE_SIZE))
    unmount()
  })

  it('createComment 成功建立回覆時不跳頁，且提示文案為「回覆成功」', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    mocks.commentCreate.mockResolvedValue({ result: true })
    const { state, unmount } = mountNoteComments()
    await flushPromises()
    const pageBefore = state.page.value

    const ok = await state.createComment({
      content: '回覆內容',
      is_anonymous: false,
      parent_comment_id: 1,
    })

    expect(ok).toBe(true)
    expect(mocks.success).toHaveBeenCalledWith('回覆成功')
    expect(state.page.value).toBe(pageBefore)
    unmount()
  })

  it('createComment 業務失敗（result:false）時顯示錯誤訊息並回傳 false', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    mocks.commentCreate.mockResolvedValue({ result: false, message: '內容違反規範' })
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    const ok = await state.createComment({ content: '違規內容', is_anonymous: false })

    expect(ok).toBe(false)
    expect(mocks.error).toHaveBeenCalledWith('內容違反規範')
    unmount()
  })

  it('createComment 發生例外時顯示錯誤 toast 並回傳 false', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    mocks.commentCreate.mockRejectedValue(new Error('network down'))
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    const ok = await state.createComment({ content: '留言', is_anonymous: false })

    expect(ok).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(expect.any(Error), '留言失敗')
    unmount()
  })

  it('updateComment 成功時顯示成功訊息並重新載入', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    mocks.commentUpdate.mockResolvedValue({ result: true })
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    const ok = await state.updateComment(1, { content: '修改內容' })

    expect(ok).toBe(true)
    expect(mocks.success).toHaveBeenCalledWith('修改成功')
    unmount()
  })

  it('updateComment 業務失敗時顯示錯誤訊息並回傳 false', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    mocks.commentUpdate.mockResolvedValue({ result: false, message: '編輯時限已過' })
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    const ok = await state.updateComment(1, { content: '修改內容' })

    expect(ok).toBe(false)
    expect(mocks.error).toHaveBeenCalledWith('編輯時限已過')
    unmount()
  })

  it('updateComment 發生例外時顯示錯誤 toast 並回傳 false', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    mocks.commentUpdate.mockRejectedValue(new Error('network down'))
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    const ok = await state.updateComment(1, { content: '修改內容' })

    expect(ok).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(expect.any(Error), '修改失敗')
    unmount()
  })

  it('deleteComment 成功時呼叫 API 並在 afterSuccess 重新載入', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    mocks.commentDelete.mockResolvedValue({ result: true })
    const { state, unmount } = mountNoteComments()
    await flushPromises()
    mocks.commentList.mockClear()

    await state.deleteComment(1)

    expect(mocks.commentDelete).toHaveBeenCalledWith(10, 1)
    expect(mocks.commentList).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('deleteComment 業務失敗時 run() 回傳 false，confirmAndDelete 不觸發 afterSuccess', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    mocks.commentDelete.mockResolvedValue({ result: false, message: '無法刪除' })
    const { state, unmount } = mountNoteComments()
    await flushPromises()
    mocks.commentList.mockClear()

    await state.deleteComment(1)

    expect(mocks.error).toHaveBeenCalledWith('無法刪除')
    expect(mocks.commentList).not.toHaveBeenCalled()
    unmount()
  })

  it('isMine：登入後依 commentAPI.mine 回傳的 id 集合判斷是否為自己的留言', async () => {
    loginAsUser()
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    mocks.commentMine.mockResolvedValue({ result: true, data: [1, 2, 3] })
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    expect(state.isMine(2)).toBe(true)
    expect(state.isMine(99)).toBe(false)
    unmount()
  })

  it('isMine：未登入時一律為 false，不呼叫 commentAPI.mine', async () => {
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    expect(mocks.commentMine).not.toHaveBeenCalled()
    expect(state.isMine(1)).toBe(false)
    unmount()
  })

  it('登入後取得自己留言 id 清單失敗時安靜降級為空集合', async () => {
    loginAsUser()
    mocks.commentList.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    mocks.commentMine.mockRejectedValue(new Error('network down'))
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    expect(state.isMine(1)).toBe(false)
    unmount()
  })

  it('fetchComments 發生例外時清空留言並顯示錯誤 toast', async () => {
    mocks.commentList.mockRejectedValue(new Error('network down'))
    const { state, unmount } = mountNoteComments()
    await flushPromises()

    expect(state.threads.value).toEqual([])
    expect(state.total.value).toBe(0)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      expect.any(Error),
      '載入留言失敗',
    )
    unmount()
  })
})
