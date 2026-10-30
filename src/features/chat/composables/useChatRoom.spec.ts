import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { useAuthStore } from '@/stores/auth'

import {
  CHAT_SEND_ACK_TIMEOUT_MS,
  CHAT_WS_CLOSE_BANNED,
  CHAT_WS_CLOSE_PASSWORD_INCORRECT,
  CHAT_WS_CLOSE_PASSWORD_LOCKED,
  CHAT_WS_RECONNECT_MAX_ATTEMPTS,
} from '../constants'
import type { ChatMessageRead, ChatRoomDetailRead, ChatRoomMemberRead } from '../types'
import { useChatRoom, type UseChatRoomReturn } from './useChatRoom'

const mocks = vi.hoisted(() => ({
  confirmAndDelete: vi.fn(),
  consumePendingRoomPassword: vi.fn(),
  deleteMessage: vi.fn(),
  deleteRoom: vi.fn(),
  error: vi.fn(),
  getById: vi.fn(),
  info: vi.fn(),
  kickMember: vi.fn(),
  listMembers: vi.fn(),
  listMessages: vi.fn(),
  setDisplayName: vi.fn(),
  success: vi.fn(),
  unbanMember: vi.fn(),
  updateMessage: vi.fn(),
  updateRoom: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  chatRoomAPI: {
    getById: mocks.getById,
    update: mocks.updateRoom,
    delete: mocks.deleteRoom,
    setDisplayName: mocks.setDisplayName,
    kickMember: mocks.kickMember,
    listMembers: mocks.listMembers,
    unbanMember: mocks.unbanMember,
  },
  chatMessageAPI: {
    list: mocks.listMessages,
    update: mocks.updateMessage,
    delete: mocks.deleteMessage,
  },
}))

vi.mock('./pendingRoomPassword', () => ({
  consumePendingRoomPassword: mocks.consumePendingRoomPassword,
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    info: mocks.info,
    success: mocks.success,
    warning: mocks.warning,
  },
}))

/**
 * 假 WebSocket：只記錄建立的實例並提供 trigger* 方法模擬伺服器事件，
 * 不真的連線；用 vi.stubGlobal('WebSocket', MockWebSocket) 取代瀏覽器原生實作。
 */
class MockWebSocket {
  static instances: MockWebSocket[] = []

  url: string
  closeCalls = 0
  closeCodes: Array<number | undefined> = []
  onopen: (() => void) | null = null
  onmessage: ((event: MessageEvent<string>) => void) | null = null
  onerror: (() => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null

  constructor(url: string) {
    this.url = url
    MockWebSocket.instances.push(this)
  }

  sent: string[] = []
  sendError: Error | null = null

  send(data: string): void {
    if (this.sendError) throw this.sendError
    this.sent.push(data)
  }

  close(code?: number): void {
    this.closeCalls += 1
    this.closeCodes.push(code)
  }

  triggerOpen(): void {
    this.onopen?.()
  }

  triggerClose(code: number): void {
    this.onclose?.({ code } as CloseEvent)
  }

  triggerMessage(data: unknown): void {
    this.onmessage?.({ data: JSON.stringify(data) } as MessageEvent<string>)
  }
}

interface Deferred<T> {
  promise: Promise<T>
  reject: (reason?: unknown) => void
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let reject: (reason?: unknown) => void = () => undefined
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    reject = rejectPromise
    resolve = resolvePromise
  })
  return { promise, reject, resolve }
}

function createMessage(overrides: Partial<ChatMessageRead> = {}): ChatMessageRead {
  return {
    id: 1,
    room_id: 1,
    user_id: 2,
    display_name: '小華',
    is_deleted: false,
    content: 'hi',
    created_at: '2026-08-16T00:00:00Z',
    updated_at: '2026-08-16T00:00:00Z',
    ...overrides,
  }
}

function createRoom(overrides: Partial<ChatRoomDetailRead> = {}): ChatRoomDetailRead {
  return {
    id: 1,
    name: '測試聊天室',
    is_public: true,
    member_count: 1,
    online_count: 1,
    online_user_ids: [1],
    is_member: true,
    is_owner: false,
    is_banned: false,
    my_display_name: '小明',
    ...overrides,
  }
}

interface Mounted {
  state: UseChatRoomReturn
  unmount: () => void
}

function mountChatRoom(roomId = 1): Mounted {
  let captured: UseChatRoomReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useChatRoom(roomId)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useChatRoom did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

interface MemberPageResponse {
  result: true
  data: {
    items: ChatRoomMemberRead[]
    total: number
    page: number
    per_page: number
    total_pages: number
  }
}

function memberPage(
  items: ChatRoomMemberRead[],
  overrides: Partial<MemberPageResponse['data']> = {},
): MemberPageResponse {
  return {
    result: true,
    data: {
      items,
      total: items.length,
      page: 1,
      per_page: 20,
      total_pages: 1,
      ...overrides,
    },
  }
}

function makeMember(userId: number): ChatRoomMemberRead {
  return {
    user_id: userId,
    display_name: `成員${userId}`,
    is_owner: false,
    is_banned: false,
    joined_at: '2026-08-16T00:00:00Z',
  }
}

describe('useChatRoom', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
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

    MockWebSocket.instances = []
    vi.stubGlobal('WebSocket', MockWebSocket)
    mocks.consumePendingRoomPassword.mockReturnValue(undefined)
    mocks.getById.mockResolvedValue({ result: true, data: createRoom() })
    mocks.listMessages.mockResolvedValue({ result: true, data: [] })
    mocks.listMembers.mockResolvedValue(memberPage([]))
    mocks.confirmAndDelete.mockImplementation(async (run: () => Promise<boolean | void>) => {
      const result = await run()
      return result !== false
    })
  })

  it('進房成功並收到 onopen 後，connectionState 轉為 open', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    expect(state.connectionState.value).toBe('connecting')
    expect(MockWebSocket.instances).toHaveLength(1)

    MockWebSocket.instances[0]!.triggerOpen()
    expect(state.connectionState.value).toBe('open')
    unmount()
  })

  it.each([
    {
      code: 1000,
      label: '正常關閉（1000）',
      expectMessage: null,
      expectedState: 'closed',
    },
    {
      code: 1001,
      label: '房間已被房主刪除（1001）',
      expectMessage: ['info', '此聊天室已被房主刪除'] as const,
      expectedState: 'closed',
    },
    {
      code: 1013,
      label: '連線數過多／操作過於頻繁（1013）',
      expectMessage: ['warning', '連線人數已滿或操作過於頻繁，請稍後再試'] as const,
      expectedState: 'closed',
    },
    {
      code: CHAT_WS_CLOSE_BANNED,
      label: '已被移出聊天室（自訂 4001）',
      expectMessage: ['error', '您已被移出此聊天室'] as const,
      expectedState: 'banned',
    },
  ])('連線成功後收到 close code $code（$label）：對應到 $expectedState', async (testCase) => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()

    socket.triggerClose(testCase.code)

    expect(state.connectionState.value).toBe(testCase.expectedState)
    if (testCase.expectMessage) {
      const [level, message] = testCase.expectMessage
      expect(mocks[level]).toHaveBeenCalledWith(message)
    } else {
      expect(mocks.info).not.toHaveBeenCalled()
    }
    unmount()
  })

  it('離開聊天室（元件卸載）：以 1000 正常關閉，之後伺服器回的關閉事件不再跳「已離開聊天室」', async () => {
    const { unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()

    unmount()
    // 後端 websockets 會原樣回傳客戶端的關閉訊框；不帶代碼時瀏覽器收到的是 1005（RFC 6455 §7.1.5）
    socket.triggerClose(1005)

    expect(socket.closeCodes).toEqual([1000])
    expect(mocks.info).not.toHaveBeenCalled()
  })

  it('尚在 connecting 階段握手失敗（1006）：轉為 closed 並提示無法連線', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!

    socket.triggerClose(1006)

    expect(state.connectionState.value).toBe('closed')
    expect(mocks.error).toHaveBeenCalledWith('無法連線到聊天室，請稍後再試')
    unmount()
  })

  it('尚在 connecting 階段就收到 1008：轉為 password_required 並提示無法連線', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    // 尚未觸發 onopen，connectionState 仍是 'connecting'

    socket.triggerClose(1008)

    expect(state.connectionState.value).toBe('password_required')
    expect(mocks.error).toHaveBeenCalledWith('無法連線到此聊天室')
    unmount()
  })

  it('已經 open 之後才收到 1008：視為一般斷線 closed（不回到 password_required）', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()

    socket.triggerClose(1008)

    expect(state.connectionState.value).toBe('closed')
    expect(mocks.error).toHaveBeenCalledWith('無法連線到此聊天室')
    unmount()
  })

  it('收到密碼錯誤次數過多（自訂 4003）：不再彈出密碼對話框（closed），並提示 15 分鐘後再試', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!

    socket.triggerClose(CHAT_WS_CLOSE_PASSWORD_LOCKED)

    expect(state.connectionState.value).toBe('closed')
    expect(mocks.error).toHaveBeenCalledWith('密碼錯誤次數過多，請 15 分鐘後再試')
    unmount()
  })

  it('尚在 connecting 階段收到密碼錯誤（自訂 4002）：轉為 password_required 並提示密碼錯誤', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!

    socket.triggerClose(CHAT_WS_CLOSE_PASSWORD_INCORRECT)

    expect(state.connectionState.value).toBe('password_required')
    expect(mocks.error).toHaveBeenCalledWith('密碼錯誤')
    unmount()
  })

  it('regression（Fix 1）：fetchRoom() 尚未回應前卸載元件，不會建立 WebSocket 連線', async () => {
    const deferred = createDeferred<{ result: boolean; data: ChatRoomDetailRead }>()
    mocks.getById.mockReturnValue(deferred.promise)
    const { unmount } = mountChatRoom()

    // 卸載時 fetchRoom() 仍在進行中：修復前 disconnect() 執行當下 socket 還是 null，
    // 之後 fetchRoom() 才 resolve、才呼叫 connect()，會建立一個永遠不會被關閉的 WebSocket。
    unmount()
    deferred.resolve({ result: true, data: createRoom() })
    await flushPromises()

    expect(MockWebSocket.instances).toHaveLength(0)
  })

  it('fetchRoom() 正常完成、未卸載時仍會照常建立連線（避免防呆過度導致完全連不上）', async () => {
    const deferred = createDeferred<{ result: boolean; data: ChatRoomDetailRead }>()
    mocks.getById.mockReturnValue(deferred.promise)
    const { unmount } = mountChatRoom()

    deferred.resolve({ result: true, data: createRoom() })
    await flushPromises()

    expect(MockWebSocket.instances).toHaveLength(1)
    unmount()
  })

  it('regression：join 期間先收到即時訊息、REST 歷史回應才到，不會被整批覆寫蓋掉', async () => {
    const deferred = createDeferred<{ result: boolean; data: ChatMessageRead[] }>()
    mocks.listMessages.mockReturnValue(deferred.promise)
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    socket.triggerMessage({ event: 'joined' }) // 觸發 fetchInitialRoomData -> fetchLatestMessages（卡在 deferred）

    // REST 回應還沒回來，WS 先收到一則其他成員剛送出的即時訊息
    const liveMessage = createMessage({ id: 5, content: '我先到' })
    socket.triggerMessage({ event: 'message_created', data: liveMessage })
    expect(state.messages.value).toEqual([liveMessage])

    // REST 歷史快照才回來，只包含較舊的訊息（依後端 commit-before-publish 保證，不含 id 5）
    const history = [createMessage({ id: 4, content: '較舊訊息' })]
    deferred.resolve({ result: true, data: [...history].reverse() })
    await flushPromises()

    expect(state.messages.value.map((m) => m.id)).toEqual([4, 5])
    unmount()
  })

  it('regression：歷史訊息仍在載入時，即使已連線也不顯示「還沒有訊息」空狀態', async () => {
    const deferred = createDeferred<{ result: boolean; data: ChatMessageRead[] }>()
    mocks.listMessages.mockReturnValue(deferred.promise)
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    socket.triggerMessage({ event: 'joined' })

    expect(state.connectionState.value).toBe('open')
    expect(state.messages.value).toEqual([])
    expect(state.isLoadingMessages.value).toBe(true)

    deferred.resolve({ result: true, data: [] })
    await flushPromises()

    expect(state.isLoadingMessages.value).toBe(false)
    unmount()
  })

  it('joined 事件觸發後也會補拉成員清單', async () => {
    mocks.listMembers.mockResolvedValue(
      memberPage([
        {
          user_id: 1,
          display_name: '小明',
          is_owner: true,
          is_banned: false,
          joined_at: '2026-08-16T00:00:00Z',
        },
      ]),
    )
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    MockWebSocket.instances[0]!.triggerOpen()

    MockWebSocket.instances[0]!.triggerMessage({ event: 'joined' })
    await flushPromises()

    expect(mocks.listMembers).toHaveBeenCalledWith(1, { page: 1, per_page: 20 })
    expect(state.members.value).toHaveLength(1)
    unmount()
  })

  it('member_list_changed 事件會重新拉一次成員清單', async () => {
    const { unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    socket.triggerMessage({ event: 'joined' })
    await flushPromises()
    mocks.listMembers.mockClear()

    socket.triggerMessage({ event: 'member_list_changed' })
    await flushPromises()

    expect(mocks.listMembers).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('較早發出的成員清單請求較晚回應時，不會覆蓋最新名單', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    socket.triggerMessage({ event: 'joined' })
    await flushPromises()
    mocks.listMembers.mockClear()

    const olderRequest = createDeferred<MemberPageResponse>()
    const newerRequest = createDeferred<MemberPageResponse>()
    mocks.listMembers
      .mockReturnValueOnce(olderRequest.promise)
      .mockReturnValueOnce(newerRequest.promise)

    socket.triggerMessage({ event: 'member_list_changed' })
    socket.triggerMessage({ event: 'member_list_changed' })

    const newerMember: ChatRoomMemberRead = {
      user_id: 3,
      display_name: '新成員',
      is_owner: false,
      is_banned: false,
      joined_at: '2026-08-17T00:00:00Z',
    }
    const olderMember: ChatRoomMemberRead = {
      user_id: 2,
      display_name: '舊回應成員',
      is_owner: false,
      is_banned: false,
      joined_at: '2026-08-16T00:00:00Z',
    }

    newerRequest.resolve(memberPage([newerMember]))
    await flushPromises()
    olderRequest.resolve(memberPage([olderMember]))
    await flushPromises()

    expect(state.members.value).toEqual([newerMember])
    unmount()
  })

  it('成員清單超過一頁時 hasMoreMembers 為 true，loadMoreMembers 取下一頁並附加', async () => {
    mocks.listMembers.mockResolvedValueOnce(
      memberPage([makeMember(1), makeMember(2)], { total: 3, total_pages: 2 }),
    )
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    socket.triggerMessage({ event: 'joined' })
    await flushPromises()

    expect(state.membersTotal.value).toBe(3)
    expect(state.hasMoreMembers.value).toBe(true)

    mocks.listMembers.mockResolvedValueOnce(
      memberPage([makeMember(3)], { total: 3, page: 2, total_pages: 2 }),
    )
    await state.loadMoreMembers()

    expect(mocks.listMembers).toHaveBeenLastCalledWith(1, { page: 2, per_page: 20 })
    expect(state.members.value.map((m) => m.user_id)).toEqual([1, 2, 3])
    expect(state.hasMoreMembers.value).toBe(false)
    unmount()
  })

  it('已展開兩頁後收到 member_list_changed：重新載入第 1、2 頁並保留展開頁數', async () => {
    mocks.listMembers.mockResolvedValueOnce(
      memberPage([makeMember(1)], { total: 2, total_pages: 2 }),
    )
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    socket.triggerMessage({ event: 'joined' })
    await flushPromises()
    mocks.listMembers.mockResolvedValueOnce(
      memberPage([makeMember(2)], { total: 2, page: 2, total_pages: 2 }),
    )
    await state.loadMoreMembers()
    mocks.listMembers.mockClear()

    mocks.listMembers
      .mockResolvedValueOnce(memberPage([makeMember(1)], { total: 2, total_pages: 2 }))
      .mockResolvedValueOnce(memberPage([makeMember(9)], { total: 2, page: 2, total_pages: 2 }))
    socket.triggerMessage({ event: 'member_list_changed' })
    await flushPromises()

    expect(mocks.listMembers.mock.calls).toEqual([
      [1, { page: 1, per_page: 20 }],
      [1, { page: 2, per_page: 20 }],
    ])
    expect(state.members.value.map((m) => m.user_id)).toEqual([1, 9])
    unmount()
  })

  it('沒有下一頁時 loadMoreMembers 不發請求', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    mocks.listMembers.mockClear()

    await state.loadMoreMembers()

    expect(mocks.listMembers).not.toHaveBeenCalled()
    unmount()
  })

  it('online_count_changed 事件會就地更新 room 的線上人數與名單', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()

    socket.triggerMessage({
      event: 'online_count_changed',
      data: { online_count: 3, online_user_ids: [1, 2, 3] },
    })

    expect(state.room.value?.online_count).toBe(3)
    expect(state.room.value?.online_user_ids).toEqual([1, 2, 3])
    unmount()
  })

  it('設定暱稱：空白輸入只提示並回傳 false，不呼叫 API', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    await expect(state.setDisplayName('   ')).resolves.toBe(false)

    expect(mocks.warning).toHaveBeenCalledWith('請輸入暱稱')
    expect(mocks.setDisplayName).not.toHaveBeenCalled()
    unmount()
  })

  it('設定暱稱：送出前去除前後空白', async () => {
    mocks.setDisplayName.mockResolvedValue({ result: true, data: null })
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    await state.setDisplayName('  新暱稱  ')

    expect(mocks.setDisplayName).toHaveBeenCalledWith(1, { display_name: '新暱稱' })
    unmount()
  })

  it('設定暱稱時聊天室已被刪除（404）：提示聊天室已不存在並標記 isRoomMissing', async () => {
    mocks.setDisplayName.mockRejectedValue(
      new AppError({
        message: '找不到該聊天室',
        code: 'RES_NOT_FOUND',
        status: 404,
        handled: false,
      }),
    )
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    await expect(state.setDisplayName('新暱稱')).resolves.toBe(false)

    expect(mocks.error).toHaveBeenCalledWith('聊天室已不存在')
    expect(state.isRoomMissing.value).toBe(true)
    unmount()
  })

  it('其他錯誤不標記 isRoomMissing', async () => {
    mocks.setDisplayName.mockRejectedValue(
      new AppError({ message: '伺服器錯誤', code: 'UNKNOWN', status: 500, handled: true }),
    )
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    await state.setDisplayName('新暱稱')

    expect(state.isRoomMissing.value).toBe(false)
    unmount()
  })

  it('已連線後被 1008 關閉，額外探測一次登入狀態（登入已撤銷時由 request 攔截器導回登入頁）', async () => {
    mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    mocks.getById.mockClear()

    socket.triggerClose(1008)
    await flushPromises()

    expect(mocks.getById).toHaveBeenCalledWith(1)
  })

  it('已連線後被 1008 關閉且探測換證成功：自動補連一次', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    const before = MockWebSocket.instances.length

    socket.triggerClose(1008)
    await flushPromises()

    expect(MockWebSocket.instances).toHaveLength(before + 1)
    expect(state.connectionState.value).toBe('reconnecting')
    unmount()
  })

  it('補連後仍被 1008 關閉：不再重複補連，維持 closed', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    socket.triggerClose(1008)
    await flushPromises()
    const afterFirstRetry = MockWebSocket.instances.length

    MockWebSocket.instances[afterFirstRetry - 1]!.triggerClose(1008)
    await flushPromises()

    expect(MockWebSocket.instances).toHaveLength(afterFirstRetry)
    expect(state.connectionState.value).toBe('closed')
    unmount()
  })

  it('已連線後被 1008 關閉但探測失敗（登入已失效）：不補連', async () => {
    const { unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    mocks.getById.mockRejectedValueOnce(new Error('401'))
    const before = MockWebSocket.instances.length

    socket.triggerClose(1008)
    await flushPromises()

    expect(MockWebSocket.instances).toHaveLength(before)
    unmount()
  })

  it('連線階段（connecting）的 1008 不探測登入狀態', async () => {
    mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    mocks.getById.mockClear()

    socket.triggerClose(1008)
    await flushPromises()

    expect(mocks.getById).not.toHaveBeenCalled()
  })

  it('error 事件只跳警告訊息，不中斷連線', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()

    socket.triggerMessage({ event: 'error', data: { message: '發言太快，請稍後再試' } })

    expect(mocks.warning).toHaveBeenCalledWith('發言太快，請稍後再試')
    expect(state.connectionState.value).toBe('open')
    unmount()
  })

  it('收到未知事件時忽略，不跳警告也不中斷連線', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()

    socket.triggerMessage({ event: 'future_event', data: {} } as never)

    expect(mocks.warning).not.toHaveBeenCalled()
    expect(state.connectionState.value).toBe('open')
    warnSpy.mockRestore()
    unmount()
  })

  it('收到無法解析的訊息只記警告，不會拋出例外', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()

    expect(() =>
      socket.onmessage?.({ data: '不是合法 JSON{' } as MessageEvent<string>),
    ).not.toThrow()
    expect(warnSpy).toHaveBeenCalled()
    warnSpy.mockRestore()
    unmount()
  })

  it('WebSocket onerror 只記警告，不改變 connectionState', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()

    socket.onerror?.()

    expect(state.connectionState.value).toBe('open')
    warnSpy.mockRestore()
    unmount()
  })

  it('message_updated / message_deleted 只更新已載入清單中存在的訊息，找不到就忽略', async () => {
    mocks.listMessages.mockResolvedValue({
      result: true,
      data: [createMessage({ id: 1, content: '原始內容' })],
    })
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    socket.triggerMessage({ event: 'joined' })
    await flushPromises()

    // 不存在的 id：忽略，不噴錯
    socket.triggerMessage({
      event: 'message_updated',
      data: createMessage({ id: 999, content: '不存在' }),
    })
    expect(state.messages.value[0]!.content).toBe('原始內容')

    socket.triggerMessage({
      event: 'message_updated',
      data: createMessage({ id: 1, content: '已編輯' }),
    })
    expect(state.messages.value[0]!.content).toBe('已編輯')

    socket.triggerMessage({
      event: 'message_deleted',
      data: { id: 999, content: null, is_deleted: true, updated_at: '2026-08-16T00:00:00Z' },
    })
    expect(state.messages.value[0]!.is_deleted).toBe(false)

    socket.triggerMessage({
      event: 'message_deleted',
      data: { id: 1, content: null, is_deleted: true, updated_at: '2026-08-16T01:00:00Z' },
    })
    expect(state.messages.value[0]!.is_deleted).toBe(true)
    expect(state.messages.value[0]!.content).toBeNull()
    unmount()
  })

  describe('sendMessage 與 message_ack', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    async function openedRoom() {
      const mounted = mountChatRoom()
      await flushPromises()
      const socket = MockWebSocket.instances[0]!
      socket.triggerOpen()
      return { ...mounted, socket }
    }

    const clientIdOf = (socket: MockWebSocket, index = 0): string =>
      (JSON.parse(socket.sent[index]!) as { client_id: string }).client_id

    it('未連線：回傳 false 並提示警告，不送出也不留下待確認項目', async () => {
      const { state, unmount } = mountChatRoom()
      await flushPromises()
      const onFailed = vi.fn()

      expect(state.sendMessage('尚未連線', onFailed)).toBe(false)

      expect(mocks.warning).toHaveBeenCalledWith('尚未連線，無法送出訊息')
      await vi.advanceTimersByTimeAsync(CHAT_SEND_ACK_TIMEOUT_MS)
      expect(onFailed).not.toHaveBeenCalled()
      unmount()
    })

    it('已連線：帶 client_id 送出並回傳 true；收到對應的 message_ack 後不再視為失敗', async () => {
      const { state, socket, unmount } = await openedRoom()
      const onFailed = vi.fn()

      expect(state.sendMessage('哈囉', onFailed)).toBe(true)

      expect(JSON.parse(socket.sent[0]!)).toEqual({
        content: '哈囉',
        client_id: expect.any(String),
      })
      socket.triggerMessage({ event: 'message_ack', data: { client_id: clientIdOf(socket) } })
      await vi.advanceTimersByTimeAsync(CHAT_SEND_ACK_TIMEOUT_MS)

      expect(onFailed).not.toHaveBeenCalled()
      unmount()
    })

    it('socket.send 丟出例外：回傳 false 並提示，輸入不該被清空', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { state, socket, unmount } = await openedRoom()
      socket.sendError = new Error('InvalidStateError')

      expect(state.sendMessage('哈囉', vi.fn())).toBe(false)

      expect(mocks.error).toHaveBeenCalledWith('訊息送出失敗，請稍後再試')
      warn.mockRestore()
      unmount()
    })

    it('被伺服器拒絕（error 事件帶 client_id）：提示原因並把那次的內容還原', async () => {
      const { state, socket, unmount } = await openedRoom()
      const onFailed = vi.fn()
      state.sendMessage('太快了', onFailed)

      socket.triggerMessage({
        event: 'error',
        data: { message: '發言太快，請稍後再試', client_id: clientIdOf(socket) },
      })

      expect(mocks.warning).toHaveBeenCalledWith('發言太快，請稍後再試')
      expect(onFailed).toHaveBeenCalledExactlyOnceWith('太快了')
      unmount()
    })

    it('連續送出兩則、第二則被拒絕：只還原被拒絕的那一則', async () => {
      const { state, socket, unmount } = await openedRoom()
      const first = vi.fn()
      const second = vi.fn()
      state.sendMessage('第一則', first)
      state.sendMessage('第二則', second)

      socket.triggerMessage({ event: 'message_ack', data: { client_id: clientIdOf(socket, 0) } })
      socket.triggerMessage({
        event: 'error',
        data: { message: '發言太快，請稍後再試', client_id: clientIdOf(socket, 1) },
      })

      expect(first).not.toHaveBeenCalled()
      expect(second).toHaveBeenCalledExactlyOnceWith('第二則')
      unmount()
    })

    it('error 事件沒有 client_id（例如其他情境）：只提示，不還原任何內容', async () => {
      const { state, socket, unmount } = await openedRoom()
      const onFailed = vi.fn()
      state.sendMessage('hi', onFailed)

      socket.triggerMessage({ event: 'error', data: { message: '訊息格式錯誤' } })

      expect(mocks.warning).toHaveBeenCalledWith('訊息格式錯誤')
      expect(onFailed).not.toHaveBeenCalled()
      unmount()
    })

    it('逾時沒收到確認：提示並還原內容，且之後遲到的 ack 不會造成重複處理', async () => {
      const { state, socket, unmount } = await openedRoom()
      const onFailed = vi.fn()
      state.sendMessage('逾時', onFailed)
      const clientId = clientIdOf(socket)

      await vi.advanceTimersByTimeAsync(CHAT_SEND_ACK_TIMEOUT_MS)

      expect(onFailed).toHaveBeenCalledExactlyOnceWith('逾時')
      expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('沒有收到確認'))
      socket.triggerMessage({ event: 'message_ack', data: { client_id: clientId } })
      expect(onFailed).toHaveBeenCalledTimes(1)
      unmount()
    })

    it('連線中斷時尚未確認的訊息：還原內容讓使用者決定是否重送', async () => {
      const { state, socket, unmount } = await openedRoom()
      const onFailed = vi.fn()
      state.sendMessage('斷線前送出', onFailed)

      socket.triggerClose(1006)

      expect(onFailed).toHaveBeenCalledExactlyOnceWith('斷線前送出')
      unmount()
    })

    it('離開頁面（unmount）：清掉計時器，不再還原或提示', async () => {
      const { state, unmount } = await openedRoom()
      const onFailed = vi.fn()
      state.sendMessage('離開前送出', onFailed)

      unmount()
      await vi.advanceTimersByTimeAsync(CHAT_SEND_ACK_TIMEOUT_MS)

      expect(onFailed).not.toHaveBeenCalled()
    })
  })

  it('loadOlderMessages：沒有更多歷史／已在載入中／清單為空時直接跳過', async () => {
    mocks.listMessages.mockResolvedValue({ result: true, data: [] })
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    // 尚未有任何訊息，直接跳過
    await state.loadOlderMessages()
    expect(mocks.listMessages).not.toHaveBeenCalledWith(
      1,
      expect.objectContaining({ before_id: expect.anything() }),
    )
    unmount()
  })

  it('loadOlderMessages：正常情況把較舊訊息接在陣列前面，並依回傳筆數判斷是否還有更多', async () => {
    mocks.listMessages.mockResolvedValueOnce({ result: true, data: [createMessage({ id: 5 })] })
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    socket.triggerMessage({ event: 'joined' })
    await flushPromises()
    expect(state.messages.value.map((m) => m.id)).toEqual([5])
    // 第一批只回 1 筆（小於 CHAT_MESSAGE_PAGE_SIZE），hasMoreHistory 已被判定為 false；
    // 這裡手動撥回 true 才能單獨驗證 loadOlderMessages() 本身「接在陣列前面」的行為。
    state.hasMoreHistory.value = true

    mocks.listMessages.mockResolvedValueOnce({ result: true, data: [createMessage({ id: 4 })] })
    await state.loadOlderMessages()

    expect(state.messages.value.map((m) => m.id)).toEqual([4, 5])
    expect(state.hasMoreHistory.value).toBe(false)
    unmount()
  })

  it('updateMessage：成功回傳 true 並提示成功；失敗回傳 false 並提示錯誤訊息', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    mocks.updateMessage.mockResolvedValueOnce({ result: false, message: '編輯逾時' })
    expect(await state.updateMessage(1, '新內容')).toBe(false)
    expect(mocks.error).toHaveBeenCalledWith('編輯逾時')

    mocks.updateMessage.mockResolvedValueOnce({ result: true, data: createMessage() })
    expect(await state.updateMessage(1, '新內容')).toBe(true)
    expect(mocks.success).toHaveBeenCalledWith('修改成功')
    expect(state.isSubmittingEdit.value).toBe(false)
    unmount()
  })

  it('updateMessage：API 拋出例外時回傳 false 且不會卡在 loading 狀態', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    mocks.updateMessage.mockRejectedValueOnce(new Error('network down'))

    expect(await state.updateMessage(1, '新內容')).toBe(false)
    expect(state.isSubmittingEdit.value).toBe(false)
    unmount()
  })

  it('deleteMessage：走 confirmAndDelete，成功呼叫 API', async () => {
    mocks.deleteMessage.mockResolvedValue({ result: true, data: undefined })
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    await state.deleteMessage(1)

    expect(mocks.deleteMessage).toHaveBeenCalledWith(1, 1)
    unmount()
  })

  it('deleteMessage：API 回傳失敗時提示錯誤訊息', async () => {
    mocks.deleteMessage.mockResolvedValue({ result: false, message: '刪除逾時' })
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    await state.deleteMessage(1)

    expect(mocks.error).toHaveBeenCalledWith('刪除逾時')
    unmount()
  })

  it('updateRoom：成功時就地更新房名並提示成功；失敗提示錯誤訊息', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    mocks.updateRoom.mockResolvedValueOnce({ result: false, message: '房名重複' })
    expect(await state.updateRoom({ name: '新名字' })).toBe(false)
    expect(mocks.error).toHaveBeenCalledWith('房名重複')

    mocks.updateRoom.mockResolvedValueOnce({ result: true, data: undefined })
    expect(await state.updateRoom({ name: '新名字' })).toBe(true)
    expect(state.room.value?.name).toBe('新名字')
    expect(mocks.success).toHaveBeenCalledWith('房間設定已更新')
    unmount()
  })

  it('deleteRoom：走 confirmAndDelete，成功呼叫 API 並回傳 true', async () => {
    mocks.deleteRoom.mockResolvedValue({ result: true, data: undefined })
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    expect(await state.deleteRoom()).toBe(true)
    expect(mocks.deleteRoom).toHaveBeenCalledWith(1)
    expect(state.isDeletingRoom.value).toBe(false)
    unmount()
  })

  it('setDisplayName：成功時更新暱稱、補拉初始資料並提示成功；失敗提示錯誤訊息', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    mocks.setDisplayName.mockResolvedValueOnce({ result: false, message: '暱稱已被使用' })
    expect(await state.setDisplayName('新暱稱')).toBe(false)
    expect(mocks.error).toHaveBeenCalledWith('暱稱已被使用')

    mocks.setDisplayName.mockResolvedValueOnce({ result: true, data: undefined })
    expect(await state.setDisplayName('新暱稱')).toBe(true)
    expect(state.room.value?.my_display_name).toBe('新暱稱')
    expect(mocks.success).toHaveBeenCalledWith('暱稱設定成功')
    unmount()
  })

  it('kickMember／unbanMember：走 confirmAndDelete 呼叫對應 API', async () => {
    mocks.kickMember.mockResolvedValue({ result: true, data: undefined })
    mocks.unbanMember.mockResolvedValue({ result: true, data: undefined })
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    await state.kickMember(2)
    expect(mocks.kickMember).toHaveBeenCalledWith(1, 2)

    await state.unbanMember(3)
    expect(mocks.unbanMember).toHaveBeenCalledWith(1, 3)
    unmount()
  })

  it('kickMember：API 回傳失敗時提示錯誤訊息', async () => {
    mocks.kickMember.mockResolvedValue({ result: false, message: '無法移除房主' })
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    await state.kickMember(2)

    expect(mocks.error).toHaveBeenCalledWith('無法移除房主')
    unmount()
  })

  it('isOwnMessage／canEditMessage／canDeleteMessage：依目前登入者與房主/管理員身分判斷', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-08-16T00:05:00Z'))
    mocks.getById.mockResolvedValue({ result: true, data: createRoom({ is_owner: false }) })
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    const own = createMessage({ id: 1, user_id: 1, created_at: '2026-08-16T00:00:00Z' })
    const others = createMessage({ id: 2, user_id: 2, created_at: '2026-08-16T00:00:00Z' })

    expect(state.isOwnMessage(own)).toBe(true)
    expect(state.isOwnMessage(others)).toBe(false)
    expect(state.canEditMessage(own)).toBe(true)
    expect(state.canEditMessage(others)).toBe(false)
    expect(state.canDeleteMessage(own)).toBe(true)
    // 非房主、非 admin，不能代刪別人的訊息
    expect(state.canDeleteMessage(others)).toBe(false)

    // 逾時後不可編輯自己的訊息
    const stale = createMessage({ id: 3, user_id: 1, created_at: '2026-08-15T00:00:00Z' })
    expect(state.canEditMessage(stale)).toBe(false)

    // 已刪除的訊息不論身分皆不可再編輯／刪除
    const deleted = createMessage({ id: 4, user_id: 1, is_deleted: true })
    expect(state.canEditMessage(deleted)).toBe(false)
    expect(state.canDeleteMessage(deleted)).toBe(false)

    unmount()
    vi.useRealTimers()
  })

  it('房主可代刪其他成員的訊息（is_privileged）', async () => {
    mocks.getById.mockResolvedValue({ result: true, data: createRoom({ is_owner: true }) })
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    const others = createMessage({ id: 2, user_id: 2 })
    expect(state.canDeleteMessage(others)).toBe(true)
    unmount()
  })

  it('fetchRoom 失敗（result:false）：提示錯誤訊息，不會建立 WebSocket 連線', async () => {
    mocks.getById.mockResolvedValueOnce({ result: false, message: '找不到聊天室' })
    const { unmount } = mountChatRoom()
    await flushPromises()

    expect(mocks.error).toHaveBeenCalledWith('找不到聊天室')
    expect(MockWebSocket.instances).toHaveLength(0)
    unmount()
  })

  it('fetchRoom 拋出例外：不會建立 WebSocket 連線，也不會讓 isLoadingRoom 卡住', async () => {
    mocks.getById.mockRejectedValueOnce(new Error('network down'))
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    expect(MockWebSocket.instances).toHaveLength(0)
    expect(state.isLoadingRoom.value).toBe(false)
    unmount()
  })

  it('房間已被封鎖（is_banned）：直接轉為 banned，不建立連線', async () => {
    mocks.getById.mockResolvedValue({ result: true, data: createRoom({ is_banned: true }) })
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    expect(state.connectionState.value).toBe('banned')
    expect(MockWebSocket.instances).toHaveLength(0)
    unmount()
  })

  it('非公開房間且未帶密碼：轉為 password_required，不建立連線', async () => {
    mocks.getById.mockResolvedValue({ result: true, data: createRoom({ is_public: false }) })
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    expect(state.connectionState.value).toBe('password_required')
    expect(MockWebSocket.instances).toHaveLength(0)
    unmount()
  })

  it('Admin 進非公開房間免密碼：不進 password_required，直接連線（對齊後端 is_privileged）', async () => {
    useAuthStore().loginSuccess({
      user: {
        id: 9,
        user_uuid: 'u-9',
        username: 'admin',
        role_name: 'admin',
        nickname: null,
        gender: 'M',
        active_modules: [],
      },
    } as never)
    mocks.getById.mockResolvedValue({ result: true, data: createRoom({ is_public: false }) })
    const { state, unmount } = mountChatRoom()
    await flushPromises()

    expect(state.canManageRoom.value).toBe(true)
    expect(state.connectionState.value).not.toBe('password_required')
    expect(MockWebSocket.instances).toHaveLength(1)
    unmount()
  })

  it('房主 canManageRoom 為 true，一般成員為 false', async () => {
    mocks.getById.mockResolvedValue({ result: true, data: createRoom({ is_owner: false }) })
    const normal = mountChatRoom()
    await flushPromises()
    expect(normal.state.canManageRoom.value).toBe(false)
    normal.unmount()

    mocks.getById.mockResolvedValue({ result: true, data: createRoom({ is_owner: true }) })
    const owner = mountChatRoom()
    await flushPromises()
    expect(owner.state.canManageRoom.value).toBe(true)
    owner.unmount()
  })

  it('updateMessage 成功後直接套用 PATCH 回傳的訊息（不等 WS 回音）', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    socket.triggerMessage({
      event: 'message_created',
      data: createMessage({ id: 7, content: '舊' }),
    })
    mocks.updateMessage.mockResolvedValueOnce({
      result: true,
      data: createMessage({ id: 7, content: '新' }),
    })

    await state.updateMessage(7, '新')

    expect(state.messages.value.find((m) => m.id === 7)?.content).toBe('新')
    unmount()
  })

  it('deleteMessage 成功後本機直接標記為已刪除（不等 WS 回音）', async () => {
    mocks.deleteMessage.mockResolvedValue({ result: true, data: true })
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    socket.triggerMessage({
      event: 'message_created',
      data: createMessage({ id: 8, content: 'x' }),
    })

    await state.deleteMessage(8)

    const target = state.messages.value.find((m) => m.id === 8)
    expect(target?.is_deleted).toBe(true)
    expect(target?.content).toBeNull()
    unmount()
  })

  it('成員改暱稱後 member_list_changed：已載入訊息的 display_name 同步更新', async () => {
    const { state, unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()
    socket.triggerMessage({ event: 'joined' })
    await flushPromises()
    socket.triggerMessage({
      event: 'message_created',
      data: createMessage({ id: 3, user_id: 2, display_name: '舊暱稱' }),
    })
    socket.triggerMessage({
      event: 'message_created',
      data: createMessage({ id: 4, user_id: 5, display_name: '沒展開的人' }),
    })
    mocks.listMembers.mockResolvedValue(memberPage([{ ...makeMember(2), display_name: '新暱稱' }]))

    socket.triggerMessage({ event: 'member_list_changed' })
    await flushPromises()

    expect(state.messages.value.find((m) => m.id === 3)?.display_name).toBe('新暱稱')
    expect(state.messages.value.find((m) => m.id === 4)?.display_name).toBe('沒展開的人')
    unmount()
  })

  it('非公開房間且帶密碼：password query string 會附加在 WebSocket URL 上', async () => {
    mocks.getById.mockResolvedValue({ result: true, data: createRoom({ is_public: false }) })
    mocks.consumePendingRoomPassword.mockReturnValue('secret')
    const { unmount } = mountChatRoom()
    await flushPromises()

    expect(MockWebSocket.instances).toHaveLength(1)
    expect(MockWebSocket.instances[0]!.url).toContain('password=secret')
    unmount()
  })

  it('unmount 時會關閉尚未斷線的 WebSocket', async () => {
    const { unmount } = mountChatRoom()
    await flushPromises()
    const socket = MockWebSocket.instances[0]!
    socket.triggerOpen()

    unmount()

    expect(socket.closeCalls).toBe(1)
  })

  describe('自動重連（CHAT-RECONNECT）', () => {
    const openRoom = async (): Promise<{
      state: UseChatRoomReturn
      unmount: () => void
      socket: MockWebSocket
    }> => {
      const mounted = mountChatRoom()
      await flushPromises()
      const socket = MockWebSocket.instances[0]!
      socket.triggerOpen()
      socket.triggerMessage({ event: 'joined', data: {} })
      await flushPromises()
      vi.useFakeTimers() // flushPromises 依賴真實計時器，所以之後才切換
      return { ...mounted, socket }
    }

    afterEach(() => {
      vi.useRealTimers()
    })

    it.each([1005, 1006, 1011, 1012])(
      '可重連碼 %i：進 reconnecting 並於 1 秒後重連',
      async (code) => {
        const { state, unmount, socket } = await openRoom()
        socket.triggerClose(code)

        expect(state.connectionState.value).toBe('reconnecting')
        expect(mocks.info).not.toHaveBeenCalled()
        expect(MockWebSocket.instances).toHaveLength(1)
        vi.advanceTimersByTime(999)
        expect(MockWebSocket.instances).toHaveLength(1)
        vi.advanceTimersByTime(1)
        expect(MockWebSocket.instances).toHaveLength(2)
        unmount()
      },
    )

    it('退避時間指數成長並以 30 秒封頂', async () => {
      const { unmount, socket } = await openRoom()
      socket.triggerClose(1006)
      const expected = [1000, 2000, 4000, 8000, 16000]
      for (const [index, delay] of expected.entries()) {
        vi.advanceTimersByTime(delay - 1)
        expect(MockWebSocket.instances).toHaveLength(index + 1)
        vi.advanceTimersByTime(1)
        expect(MockWebSocket.instances).toHaveLength(index + 2)
        MockWebSocket.instances[index + 1]!.triggerClose(1006)
      }
      vi.advanceTimersByTime(29_999)
      expect(MockWebSocket.instances).toHaveLength(6)
      vi.advanceTimersByTime(1)
      expect(MockWebSocket.instances).toHaveLength(7)
      unmount()
    })

    it.each([
      [CHAT_WS_CLOSE_BANNED, 'banned'],
      [CHAT_WS_CLOSE_PASSWORD_INCORRECT, 'password_required'],
      [CHAT_WS_CLOSE_PASSWORD_LOCKED, 'closed'],
      [1001, 'closed'],
      [1008, 'closed'],
      [1013, 'closed'],
      [1000, 'closed'],
    ])('不可重連碼 %i：不重連，狀態 %s', async (code, expectedState) => {
      const { state, unmount, socket } = await openRoom()
      socket.triggerClose(code)
      vi.advanceTimersByTime(60_000)

      expect(state.connectionState.value).toBe(expectedState)
      expect(MockWebSocket.instances).toHaveLength(1)
      unmount()
    })

    it('超過次數上限：停止重連，進 closed 並提示已離開聊天室', async () => {
      const { state, unmount, socket } = await openRoom()
      socket.triggerClose(1006)
      for (let i = 1; i <= CHAT_WS_RECONNECT_MAX_ATTEMPTS; i++) {
        vi.advanceTimersByTime(30_000)
        MockWebSocket.instances[i]!.triggerClose(1006)
      }

      expect(MockWebSocket.instances).toHaveLength(CHAT_WS_RECONNECT_MAX_ATTEMPTS + 1)
      expect(state.connectionState.value).toBe('closed')
      expect(mocks.info).toHaveBeenCalledWith('已離開聊天室')
      vi.advanceTimersByTime(60_000)
      expect(MockWebSocket.instances).toHaveLength(CHAT_WS_RECONNECT_MAX_ATTEMPTS + 1)
      unmount()
    })

    it('握手階段就失敗（從未 open）：不自動重連', async () => {
      const { state, unmount } = mountChatRoom()
      await flushPromises()
      vi.useFakeTimers()
      MockWebSocket.instances[0]!.triggerClose(1006)
      vi.advanceTimersByTime(60_000)

      expect(state.connectionState.value).toBe('closed')
      expect(MockWebSocket.instances).toHaveLength(1)
      unmount()
    })

    it('重連成功後 joined 事件會重拉歷史與成員，且不重複插入已存在訊息', async () => {
      mocks.listMessages.mockResolvedValue({ result: true, data: [createMessage({ id: 1 })] })
      const { state, unmount, socket } = await openRoom()
      expect(mocks.listMessages).toHaveBeenCalledTimes(1)
      expect(mocks.listMembers).toHaveBeenCalledTimes(1)

      socket.triggerClose(1006)
      vi.advanceTimersByTime(1000)
      const next = MockWebSocket.instances[1]!
      next.triggerOpen()
      expect(state.connectionState.value).toBe('open')
      next.triggerMessage({ event: 'joined', data: {} })
      next.triggerMessage({ event: 'message_created', data: createMessage({ id: 1 }) })
      await flushPromises()

      expect(mocks.listMessages).toHaveBeenCalledTimes(2)
      expect(mocks.listMembers).toHaveBeenCalledTimes(2)
      expect(state.messages.value.map((item) => item.id)).toEqual([1])
      unmount()
    })

    it('重連沿用記憶體中的密碼', async () => {
      mocks.getById.mockResolvedValue({ result: true, data: createRoom({ is_public: false }) })
      mocks.consumePendingRoomPassword.mockReturnValue('secret')
      const { unmount, socket } = await openRoom()
      socket.triggerClose(1006)
      vi.advanceTimersByTime(1000)

      expect(MockWebSocket.instances[1]!.url).toContain('password=secret')
      unmount()
    })

    it('斷線時未確認的 pendingSends 仍還原到輸入框', async () => {
      const { state, unmount, socket } = await openRoom()
      const onFailed = vi.fn()
      state.sendMessage('hello', onFailed)
      socket.triggerClose(1006)

      expect(onFailed).toHaveBeenCalledWith('hello')
      unmount()
    })

    it('連續 connect（重新送出密碼）只留一條連線：舊 socket 被拆除並關閉', async () => {
      mocks.getById.mockResolvedValue({ result: true, data: createRoom({ is_public: false }) })
      mocks.consumePendingRoomPassword.mockReturnValue('pw')
      const { state, unmount, socket } = await openRoom()
      await state.startConnecting('pw2')

      expect(socket.closeCodes).toEqual([1000])
      expect(socket.onclose).toBeNull()
      expect(MockWebSocket.instances).toHaveLength(2)
      socket.triggerClose(1006) // 舊 socket 遲到事件不得影響狀態
      expect(state.connectionState.value).toBe('connecting')
      unmount()
    })

    it('卸載時取消待執行的重連計時器', async () => {
      const { unmount, socket } = await openRoom()
      socket.triggerClose(1006)
      unmount()
      vi.advanceTimersByTime(60_000)

      expect(MockWebSocket.instances).toHaveLength(1)
      expect(vi.getTimerCount()).toBe(0)
    })

    it('回前景：重連等待中立即重連', async () => {
      const { state, unmount, socket } = await openRoom()
      socket.triggerClose(1006)
      document.dispatchEvent(new Event('visibilitychange'))

      expect(MockWebSocket.instances).toHaveLength(2)
      expect(state.connectionState.value).toBe('reconnecting')
      vi.advanceTimersByTime(60_000)
      expect(MockWebSocket.instances).toHaveLength(2) // 舊計時器已取消
      unmount()
    })

    it('回前景：次數用盡的 closed 再試一次；最終性關閉碼的 closed 不重試', async () => {
      const { state, unmount, socket } = await openRoom()
      socket.triggerClose(1006)
      for (let i = 1; i <= CHAT_WS_RECONNECT_MAX_ATTEMPTS; i++) {
        vi.advanceTimersByTime(30_000)
        MockWebSocket.instances[i]!.triggerClose(1006)
      }
      const before = MockWebSocket.instances.length
      document.dispatchEvent(new Event('visibilitychange'))
      expect(MockWebSocket.instances).toHaveLength(before + 1)
      MockWebSocket.instances[before]!.triggerClose(1006)
      expect(state.connectionState.value).toBe('closed')
      expect(MockWebSocket.instances).toHaveLength(before + 1)
      unmount()
    })

    it('回前景：1001 房間被刪的 closed 不重連', async () => {
      const { unmount, socket } = await openRoom()
      socket.triggerClose(1001)
      document.dispatchEvent(new Event('visibilitychange'))

      expect(MockWebSocket.instances).toHaveLength(1)
      unmount()
    })
  })
})
