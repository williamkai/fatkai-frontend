/**
 * 單一聊天室狀態：詳情、cursor 分頁歷史訊息、WebSocket 連線（收發訊息）、設定暱稱、踢人。
 *
 * 進房流程：REST 查詳情（免密碼，只需登入）→ 非公開房間需先取得密碼才能連 WS →
 * WS open 後才拉歷史訊息（後端要求先透過 WS 建立成員資格，REST 歷史訊息 API 才會放行）。
 * 密碼比照後端設計，每次連線都要重新驗證，不在前端持久化。
 */
import type { Ref } from 'vue'

import { buildWebSocketUrl } from '@/core/utils/url'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'

import { chatMessageAPI, chatRoomAPI } from '../api'
import {
  CHAT_MESSAGE_PAGE_SIZE,
  CHAT_WS_CLOSE_BANNED,
  CHAT_WS_CLOSE_PASSWORD_INCORRECT,
} from '../constants'
import { consumePendingRoomPassword } from './pendingRoomPassword'
import type { ChatEvent, ChatMessageRead, ChatRoomDetailRead, ChatRoomMemberRead } from '../types'

export type ChatConnectionState =
  | 'idle'
  | 'connecting'
  | 'open'
  | 'closed'
  | 'password_required'
  | 'banned'

export interface UseChatRoomReturn {
  isLoadingRoom: Ref<boolean>
  isLoadingMessages: Ref<boolean>
  isLoadingOlder: Ref<boolean>
  isSettingName: Ref<boolean>
  isLoadingMembers: Ref<boolean>
  room: Ref<ChatRoomDetailRead | null>
  messages: Ref<ChatMessageRead[]>
  members: Ref<ChatRoomMemberRead[]>
  hasMoreHistory: Ref<boolean>
  newMessageTick: Ref<number>
  connectionState: Ref<ChatConnectionState>
  startConnecting: (password?: string) => Promise<void>
  loadOlderMessages: () => Promise<void>
  sendMessage: (content: string) => void
  setDisplayName: (displayName: string) => Promise<boolean>
  kickMember: (userId: number) => Promise<void>
  unbanMember: (userId: number) => Promise<void>
  isOwnMessage: (message: ChatMessageRead) => boolean
}

export function useChatRoom(roomId: number): UseChatRoomReturn {
  const authStore = useAuthStore()

  const isLoadingRoom = ref(true)
  const isLoadingMessages = ref(false)
  const isLoadingOlder = ref(false)
  const isSettingName = ref(false)
  const isLoadingMembers = ref(false)

  const room = ref<ChatRoomDetailRead | null>(null)
  const messages = ref<ChatMessageRead[]>([])
  const members = ref<ChatRoomMemberRead[]>([])
  const hasMoreHistory = ref(true)
  const connectionState = ref<ChatConnectionState>('idle')
  /** 只在收到「即時新訊息」時遞增；跟 loadOlderMessages() 的陣列變動區分開，view 層只靠這個決定要不要自動捲到底 */
  const newMessageTick = ref(0)

  let socket: WebSocket | null = null

  const fetchRoom = async (): Promise<boolean> => {
    isLoadingRoom.value = true
    try {
      const res = await chatRoomAPI.getById(roomId)
      if (res.result) {
        room.value = res.data
        return true
      }
      ElMessage.error(res.message || '找不到聊天室')
      return false
    } catch (error) {
      showComposableApiErrorToast(error, '載入聊天室失敗')
      return false
    } finally {
      isLoadingRoom.value = false
    }
  }

  const fetchLatestMessages = async (): Promise<void> => {
    isLoadingMessages.value = true
    try {
      const res = await chatMessageAPI.list(roomId, { limit: CHAT_MESSAGE_PAGE_SIZE })
      if (res.result) {
        // 後端回傳依 id 由新到舊，畫面要由舊到新顯示，故 reverse
        messages.value = [...res.data].reverse()
        hasMoreHistory.value = res.data.length === CHAT_MESSAGE_PAGE_SIZE
        newMessageTick.value += 1 // 初次載入歷史訊息，view 層比照新訊息捲到底
      }
    } catch (error) {
      showComposableApiErrorToast(error, '載入歷史訊息失敗')
    } finally {
      isLoadingMessages.value = false
    }
  }

  const fetchMembers = async (): Promise<void> => {
    isLoadingMembers.value = true
    try {
      const res = await chatRoomAPI.listMembers(roomId)
      if (res.result) {
        members.value = res.data
      }
    } catch (error) {
      showComposableApiErrorToast(error, '載入成員清單失敗')
    } finally {
      isLoadingMembers.value = false
    }
  }

  const loadOlderMessages = async (): Promise<void> => {
    if (!hasMoreHistory.value || isLoadingOlder.value || messages.value.length === 0) return
    isLoadingOlder.value = true
    try {
      const oldestId = messages.value[0]!.id
      const res = await chatMessageAPI.list(roomId, {
        before_id: oldestId,
        limit: CHAT_MESSAGE_PAGE_SIZE,
      })
      if (res.result) {
        hasMoreHistory.value = res.data.length === CHAT_MESSAGE_PAGE_SIZE
        messages.value = [...[...res.data].reverse(), ...messages.value]
      }
    } catch (error) {
      showComposableApiErrorToast(error, '載入更多訊息失敗')
    } finally {
      isLoadingOlder.value = false
    }
  }

  const upsertMessage = (message: ChatMessageRead): void => {
    if (messages.value.some((item) => item.id === message.id)) return
    messages.value.push(message)
    newMessageTick.value += 1
  }

  const handleRealtimeMessage = (raw: string): void => {
    let parsed: ChatEvent
    try {
      parsed = JSON.parse(raw) as ChatEvent
    } catch (error) {
      console.warn('[useChatRoom] 收到無法解析的即時訊息', error)
      return
    }
    if (parsed.event === 'message_created') {
      upsertMessage(parsed.data as ChatMessageRead)
      return
    }
    if (parsed.event === 'member_list_changed') {
      void fetchMembers()
      return
    }
    if (parsed.event === 'online_count_changed') {
      if (room.value)
        room.value.online_count = (parsed.data as { online_count: number }).online_count
      return
    }
    // error 事件只提示、不中斷連線（例如發言太快、尚未設定暱稱）
    ElMessage.warning((parsed.data as { message: string }).message)
  }

  const connect = (password?: string): void => {
    connectionState.value = 'connecting'
    const query = password ? `?password=${encodeURIComponent(password)}` : ''
    socket = new WebSocket(buildWebSocketUrl(`/v1/chat/rooms/${roomId}/ws${query}`))

    socket.onopen = () => {
      connectionState.value = 'open'
      void fetchLatestMessages()
      void fetchMembers()
    }
    socket.onmessage = (event: MessageEvent<string>) => handleRealtimeMessage(event.data)
    socket.onerror = () => {
      console.warn('[useChatRoom] WebSocket 連線發生錯誤')
    }
    socket.onclose = (event: CloseEvent) => {
      socket = null
      const wasConnecting = connectionState.value === 'connecting'

      if (event.code === CHAT_WS_CLOSE_BANNED) {
        connectionState.value = 'banned'
        ElMessage.error('您已被移出此聊天室')
      } else if (event.code === CHAT_WS_CLOSE_PASSWORD_INCORRECT) {
        connectionState.value = 'password_required'
        ElMessage.error('密碼錯誤')
      } else if (event.code === 1008) {
        connectionState.value = wasConnecting ? 'password_required' : 'closed'
        ElMessage.error('無法連線到此聊天室')
      } else if (event.code === 1013) {
        connectionState.value = 'closed'
        ElMessage.warning('連線人數已滿或操作過於頻繁，請稍後再試')
      } else if (event.code === 1001) {
        connectionState.value = 'closed'
        ElMessage.info('此聊天室已被房主刪除')
      } else {
        connectionState.value = 'closed'
        if (event.code !== 1000 && !wasConnecting) {
          ElMessage.info('已離開聊天室')
        }
      }
    }
  }

  const disconnect = (): void => {
    socket?.close()
    socket = null
  }

  const startConnecting = async (password?: string): Promise<void> => {
    const ok = await fetchRoom()
    if (!ok || !room.value) return
    if (room.value.is_banned) {
      connectionState.value = 'banned'
      return
    }
    if (!room.value.is_public && !password) {
      connectionState.value = 'password_required'
      return
    }
    connect(password)
  }

  const sendMessage = (content: string): void => {
    if (!socket || connectionState.value !== 'open') {
      ElMessage.warning('尚未連線，無法送出訊息')
      return
    }
    socket.send(JSON.stringify({ content }))
  }

  const setDisplayName = async (displayName: string): Promise<boolean> => {
    isSettingName.value = true
    try {
      const res = await chatRoomAPI.setDisplayName(roomId, { display_name: displayName })
      if (!res.result) {
        ElMessage.error(res.message || '設定暱稱失敗')
        return false
      }
      if (room.value) room.value.my_display_name = displayName
      ElMessage.success('暱稱設定成功')
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '設定暱稱失敗')
      return false
    } finally {
      isSettingName.value = false
    }
  }

  // 踢人／解封成功後不主動呼叫 fetchMembers：後端會透過 WS 廣播 member_list_changed，
  // 操作者自己的連線也會收到，交給 handleRealtimeMessage 統一處理，避免重複打一次 API
  const kickMember = async (userId: number): Promise<void> => {
    await confirmAndDelete(
      async () => {
        const res = await chatRoomAPI.kickMember(roomId, userId)
        if (!res.result) {
          ElMessage.error(res.message || '移除成員失敗')
          return false
        }
        return true
      },
      {
        message: '確定要將此成員移出聊天室嗎？',
        successMessage: '已移除成員',
      },
    )
  }

  const unbanMember = async (userId: number): Promise<void> => {
    await confirmAndDelete(
      async () => {
        const res = await chatRoomAPI.unbanMember(roomId, userId)
        if (!res.result) {
          ElMessage.error(res.message || '解除封鎖失敗')
          return false
        }
        return true
      },
      {
        title: '解除封鎖確認',
        message: '確定要解除此成員的封鎖嗎？解除後對方可重新以密碼加入此聊天室。',
        successMessage: '已解除封鎖',
        messageBoxOptions: { type: 'warning', confirmButtonText: '解除封鎖' },
      },
    )
  }

  const isOwnMessage = (message: ChatMessageRead): boolean => message.user_id === authStore.user?.id

  onMounted(() => {
    void startConnecting(consumePendingRoomPassword(roomId))
  })

  onUnmounted(() => {
    disconnect()
  })

  return {
    isLoadingRoom,
    isLoadingMessages,
    isLoadingOlder,
    isSettingName,
    isLoadingMembers,
    room,
    messages,
    members,
    hasMoreHistory,
    newMessageTick,
    connectionState,
    startConnecting,
    loadOlderMessages,
    sendMessage,
    setDisplayName,
    kickMember,
    unbanMember,
    isOwnMessage,
  }
}
