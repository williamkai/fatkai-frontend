import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  ChatMessageRead,
  ChatRoomCreate,
  ChatRoomDetailRead,
  ChatRoomListItemRead,
  ChatRoomListParams,
  ChatRoomMemberDisplayNameUpdate,
  ChatRoomMemberRead,
} from '../types'

export const chatRoomAPI = {
  list: (params?: ChatRoomListParams) => {
    return request.get<PaginatedData<ChatRoomListItemRead>>('/v1/chat/rooms', { params })
  },

  getById: (roomId: number) => {
    return request.get<ChatRoomDetailRead>(`/v1/chat/rooms/${roomId}`)
  },

  create: (data: ChatRoomCreate) => {
    return request.post<ChatRoomListItemRead>('/v1/chat/rooms', data)
  },

  delete: (roomId: number) => {
    return request.delete<null>(`/v1/chat/rooms/${roomId}`)
  },

  setDisplayName: (roomId: number, data: ChatRoomMemberDisplayNameUpdate) => {
    return request.patch<null>(`/v1/chat/rooms/${roomId}/me`, data)
  },

  kickMember: (roomId: number, userId: number) => {
    return request.delete<null>(`/v1/chat/rooms/${roomId}/members/${userId}`)
  },

  listMembers: (roomId: number) => {
    return request.get<ChatRoomMemberRead[]>(`/v1/chat/rooms/${roomId}/members`)
  },

  unbanMember: (roomId: number, userId: number) => {
    return request.post<null>(`/v1/chat/rooms/${roomId}/members/${userId}/unban`)
  },
}

export const chatMessageAPI = {
  list: (roomId: number, params?: { before_id?: number; limit?: number }) => {
    return request.get<ChatMessageRead[]>(`/v1/chat/rooms/${roomId}/messages`, { params })
  },
}
