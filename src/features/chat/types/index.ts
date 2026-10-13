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
  /** 真實在線人數；訪客或封鎖者收到的 online_user_ids 可能是空陣列。 */
  online_count: number
  /** 僅有效成員、房主與 Admin 可取得線上使用者 ID。 */
  online_user_ids: number[]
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

export interface ChatRoomUpdate {
  name?: string
  password?: string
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

export interface ChatRoomMemberListParams {
  page: number
  per_page: number
}

export interface ChatMessageRead {
  id: number
  room_id: number
  user_id: number
  display_name: string | null
  is_deleted: boolean
  content: string | null
  created_at: string
  updated_at: string
}

export interface ChatMessageCreate {
  content: string
}

export interface ChatMessageUpdate {
  content: string
}

/** message_updated／message_deleted 共用；對齊後端 ChatMessagePatch */
export interface ChatMessagePatch {
  id: number
  room_id: number
  content: string | null
  is_deleted: boolean
  updated_at: string
}

/** 對齊後端 app/features/chat/constants.py 的 ChatEventType */
export type ChatEventType =
  | 'joined'
  | 'message_created'
  | 'message_updated'
  | 'message_deleted'
  | 'member_list_changed'
  | 'online_count_changed'
  | 'message_ack'
  | 'error'

/** online_count_changed 的 data 形狀；對齊後端 ChatRoomOnlineCountChanged */
export interface ChatRoomOnlineCountChanged {
  online_count: number
  online_user_ids: number[]
}

/**
 * WebSocket 推播信封；依 event 決定 data 形狀：
 * joined → 空物件（連線的 authorize_and_join 已 commit，成員資格確實存在，此時才可以打
 * 歷史訊息／成員清單這類要求「成員資格已存在」的 REST API，不能靠 WS onopen 判斷）；
 * message_created／message_updated → ChatMessageRead；message_deleted → ChatMessagePatch；
 * member_list_changed → 空物件（僅通知前端重新拉成員清單）；
 * online_count_changed → ChatRoomOnlineCountChanged；
 * message_ack → { client_id }（只回給送出者，表示該次送出已寫入）；
 * error → { message, client_id? }（只回給觸發的連線；帶 client_id 代表是該次送出被拒絕）
 */
export interface ChatEvent {
  event: ChatEventType
  data:
    | ChatMessageRead
    | ChatMessagePatch
    | ChatRoomOnlineCountChanged
    | { message: string; client_id?: string }
    | { client_id: string }
    | Record<string, never>
}
