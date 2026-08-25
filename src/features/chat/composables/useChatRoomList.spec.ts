import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatRoomCreate, ChatRoomListItemRead } from '../types'
import { useChatRoomList, type UseChatRoomListReturn } from './useChatRoomList'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  error: vi.fn(),
  list: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
}))

vi.mock('../api', () => ({
  chatRoomAPI: {
    list: mocks.list,
    create: mocks.create,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
  },
}))

function createRoomListItem(overrides: Partial<ChatRoomListItemRead> = {}): ChatRoomListItemRead {
  return {
    id: 1,
    name: '測試聊天室',
    is_public: true,
    member_count: 1,
    online_count: 1,
    created_at: '2026-08-16T00:00:00Z',
    ...overrides,
  }
}

interface Mounted {
  state: UseChatRoomListReturn
  unmount: () => void
}

function mountChatRoomList(): Mounted {
  let captured: UseChatRoomListReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useChatRoomList()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useChatRoomList did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useChatRoomList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.list.mockResolvedValue({
      result: true,
      data: { items: [createRoomListItem()], total: 1 },
    })
  })

  it('掛載時自動抓一次聊天室清單', async () => {
    const { state, unmount } = mountChatRoomList()
    await flushPromises()

    expect(mocks.list).toHaveBeenCalledTimes(1)
    expect(state.list.value).toHaveLength(1)
    expect(state.total.value).toBe(1)
    unmount()
  })

  it('createRoom 成功：提示成功並重新整理清單，回傳 true', async () => {
    mocks.create.mockResolvedValue({ result: true, data: createRoomListItem({ id: 2 }) })
    const { state, unmount } = mountChatRoomList()
    await flushPromises()
    mocks.list.mockClear()

    const payload: ChatRoomCreate = { name: '新房間', is_public: true }
    const ok = await state.createRoom(payload)

    expect(ok).toBe(true)
    expect(mocks.create).toHaveBeenCalledWith(payload)
    expect(mocks.success).toHaveBeenCalledWith('聊天室建立成功')
    expect(mocks.list).toHaveBeenCalledTimes(1) // 建立成功後重新拉一次清單
    expect(state.isCreating.value).toBe(false)
    unmount()
  })

  it('createRoom 失敗（result:false）：提示錯誤訊息，回傳 false，不重新整理清單', async () => {
    mocks.create.mockResolvedValue({ result: false, message: '房間數量已達上限' })
    const { state, unmount } = mountChatRoomList()
    await flushPromises()
    mocks.list.mockClear()

    const ok = await state.createRoom({ name: '新房間', is_public: true })

    expect(ok).toBe(false)
    expect(mocks.error).toHaveBeenCalledWith('房間數量已達上限')
    expect(mocks.list).not.toHaveBeenCalled()
    unmount()
  })

  it('createRoom 拋出例外：回傳 false 且不會卡在 loading 狀態', async () => {
    mocks.create.mockRejectedValue(new Error('network down'))
    const { state, unmount } = mountChatRoomList()
    await flushPromises()

    const ok = await state.createRoom({ name: '新房間', is_public: true })

    expect(ok).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      expect.any(Error),
      '建立聊天室失敗',
    )
    expect(state.isCreating.value).toBe(false)
    unmount()
  })
})
