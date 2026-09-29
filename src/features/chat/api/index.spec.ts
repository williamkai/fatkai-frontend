import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessageUpdate, ChatRoomCreate, ChatRoomUpdate } from '../types'
import { chatMessageAPI, chatRoomAPI } from './index'

const mocks = vi.hoisted(() => ({
  delete: vi.fn(),
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: {
    delete: mocks.delete,
    get: mocks.get,
    patch: mocks.patch,
    post: mocks.post,
  },
}))

describe('chatRoomAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 呼叫聊天室清單 endpoint 並帶上查詢參數', () => {
    chatRoomAPI.list({ page: 1, per_page: 20 })

    expect(mocks.get).toHaveBeenCalledWith('/v1/chat/rooms', { params: { page: 1, per_page: 20 } })
  })

  it('getById 使用指定房間 endpoint', () => {
    chatRoomAPI.getById(3)

    expect(mocks.get).toHaveBeenCalledWith('/v1/chat/rooms/3')
  })

  it('create 傳送新增聊天室 payload', () => {
    const payload: ChatRoomCreate = { name: '新房間', is_public: true }

    chatRoomAPI.create(payload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/chat/rooms', payload)
  })

  it('update 傳送指定房間的更新 payload', () => {
    const payload: ChatRoomUpdate = { name: '改名' }

    chatRoomAPI.update(3, payload)

    expect(mocks.patch).toHaveBeenCalledWith('/v1/chat/rooms/3', payload)
  })

  it('delete 使用指定房間 endpoint', () => {
    chatRoomAPI.delete(3)

    expect(mocks.delete).toHaveBeenCalledWith('/v1/chat/rooms/3')
  })

  it('setDisplayName 呼叫 /me endpoint', () => {
    chatRoomAPI.setDisplayName(3, { display_name: '小明' })

    expect(mocks.patch).toHaveBeenCalledWith('/v1/chat/rooms/3/me', { display_name: '小明' })
  })

  it('kickMember 使用指定成員 endpoint', () => {
    chatRoomAPI.kickMember(3, 7)

    expect(mocks.delete).toHaveBeenCalledWith('/v1/chat/rooms/3/members/7')
  })

  it('listMembers 呼叫成員清單 endpoint 並傳送分頁參數', () => {
    chatRoomAPI.listMembers(3, { page: 2, per_page: 20 })

    expect(mocks.get).toHaveBeenCalledWith('/v1/chat/rooms/3/members', {
      params: { page: 2, per_page: 20 },
    })
  })

  it('unbanMember 呼叫解封 endpoint', () => {
    chatRoomAPI.unbanMember(3, 7)

    expect(mocks.post).toHaveBeenCalledWith('/v1/chat/rooms/3/members/7/unban')
  })
})

describe('chatMessageAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 呼叫訊息清單 endpoint 並帶上分頁參數', () => {
    chatMessageAPI.list(3, { before_id: 10, limit: 50 })

    expect(mocks.get).toHaveBeenCalledWith('/v1/chat/rooms/3/messages', {
      params: { before_id: 10, limit: 50 },
    })
  })

  it('list 未帶參數時仍可呼叫', () => {
    chatMessageAPI.list(3)

    expect(mocks.get).toHaveBeenCalledWith('/v1/chat/rooms/3/messages', { params: undefined })
  })

  it('update 傳送指定訊息的更新 payload', () => {
    const payload: ChatMessageUpdate = { content: '編輯後的內容' }

    chatMessageAPI.update(3, 5, payload)

    expect(mocks.patch).toHaveBeenCalledWith('/v1/chat/rooms/3/messages/5', payload)
  })

  it('delete 使用指定訊息 endpoint', () => {
    chatMessageAPI.delete(3, 5)

    expect(mocks.delete).toHaveBeenCalledWith('/v1/chat/rooms/3/messages/5')
  })
})
