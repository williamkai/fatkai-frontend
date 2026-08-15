import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useAuthStore } from '@/stores/auth'

import { CHAT_WS_CLOSE_BANNED, CHAT_WS_CLOSE_PASSWORD_INCORRECT } from '../constants'
import type { ChatRoomDetailRead } from '../types'
import { useChatRoom, type UseChatRoomReturn } from './useChatRoom'

const mocks = vi.hoisted(() => ({
  consumePendingRoomPassword: vi.fn(),
  error: vi.fn(),
  getById: vi.fn(),
  info: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  chatRoomAPI: {
    getById: mocks.getById,
    update: vi.fn(),
    delete: vi.fn(),
    setDisplayName: vi.fn(),
    kickMember: vi.fn(),
    listMembers: vi.fn(),
    unbanMember: vi.fn(),
  },
  chatMessageAPI: {
    list: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('./pendingRoomPassword', () => ({
  consumePendingRoomPassword: mocks.consumePendingRoomPassword,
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
  onopen: (() => void) | null = null
  onmessage: ((event: MessageEvent<string>) => void) | null = null
  onerror: (() => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null

  constructor(url: string) {
    this.url = url
    MockWebSocket.instances.push(this)
  }

  send(): void {}

  close(): void {
    this.closeCalls += 1
  }

  triggerOpen(): void {
    this.onopen?.()
  }

  triggerClose(code: number): void {
    this.onclose?.({ code } as CloseEvent)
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
})
