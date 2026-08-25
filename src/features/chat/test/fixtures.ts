import type { ChatMessageRead, ChatRoomListItemRead, ChatRoomMemberRead } from '../types'

export function createChatRoomListItem(
  overrides: Partial<ChatRoomListItemRead> = {},
): ChatRoomListItemRead {
  return {
    id: 1,
    name: '閒聊室',
    is_public: true,
    member_count: 3,
    online_count: 1,
    created_at: '2026-08-20T08:00:00Z',
    ...overrides,
  }
}

export function createChatMessage(overrides: Partial<ChatMessageRead> = {}): ChatMessageRead {
  return {
    id: 1,
    room_id: 1,
    user_id: 1,
    display_name: '小明',
    is_deleted: false,
    content: '哈囉',
    created_at: '2026-08-25T08:00:00Z',
    updated_at: '2026-08-25T08:00:00Z',
    ...overrides,
  }
}

export function createChatRoomMember(
  overrides: Partial<ChatRoomMemberRead> = {},
): ChatRoomMemberRead {
  return {
    user_id: 1,
    display_name: '小明',
    is_owner: false,
    is_banned: false,
    joined_at: '2026-08-20T08:00:00Z',
    ...overrides,
  }
}
