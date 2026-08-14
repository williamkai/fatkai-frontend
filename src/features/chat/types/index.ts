export interface ChatRoomListItemRead {
  id: number
  name: string
  is_public: boolean
  member_count: number
  online_count: number
  created_at: string
}

export interface ChatRoomDetailRead {
  id: number
  name: string
  is_public: boolean
  member_count: number
  online_count: number
  is_member: boolean
  is_owner: boolean
  is_banned: boolean
  my_display_name: string | null
}

export interface ChatRoomCreate {
  name: string
  is_public: boolean
  password?: string | null
}

export interface ChatRoomListParams {
  page?: number
  per_page?: number
}

export interface ChatRoomMemberDisplayNameUpdate {
  display_name: string
}

export interface ChatRoomMemberRead {
  user_id: number
  display_name: string | null
  is_owner: boolean
  is_banned: boolean
  joined_at: string
}

export interface ChatMessageRead {
  id: number
  room_id: number
  user_id: number
  display_name: string | null
  is_deleted: boolean
  content: string | null
  created_at: string
}

export interface ChatMessageCreate {
  content: string
}

/** 對齊後端 app/features/chat/constants.py 的 ChatEventType */
export type ChatEventType =
  | 'message_created'
  | 'member_list_changed'
  | 'online_count_changed'
  | 'error'

/**
 * WebSocket 推播信封；依 event 決定 data 形狀：
 * message_created → ChatMessageRead；member_list_changed → 空物件（僅通知前端重新拉成員清單）；
 * online_count_changed → { online_count }；error → { message }
 */
export interface ChatEvent {
  event: ChatEventType
  data: ChatMessageRead | { online_count: number } | { message: string } | Record<string, never>
}
