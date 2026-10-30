/**
 * 單一聊天室狀態：詳情、cursor 分頁歷史訊息、WebSocket 連線（收發訊息）、設定暱稱、踢人。
 *
 * 進房流程：REST 查詳情（免密碼，只需登入）→ 非公開房間需先取得密碼才能連 WS →
 * WS open。`websocket.accept()` 會讓瀏覽器端 onopen 立刻觸發，但後端真正建立成員資格
 * 的 `authorize_and_join()`（含第一次加入時的 member INSERT + commit）是 accept() 之後
 * 才非同步跑的，onopen 當下不保證已經跑完——不能靠 onopen 判斷「成員資格已存在」，
 * 否則歷史訊息／成員清單這兩支要求成員資格的 REST API 可能在還沒 commit 前就打過去，
 * 收到 `AUTH_ACCESS_DENIED`（您尚未加入此聊天室），第一次進房時尤其明顯。
 * 後端在 `authorize_and_join()` 真正 commit 之後，會透過 WS 送一個 `joined` 事件，
 * 前端必須等到收到這個事件才能打上述兩支 API（見 `handleRealtimeMessage`）。
 * 密碼比照後端設計，每次連線都要重新驗證，不在前端持久化。
 */
import type { ComputedRef, Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import { buildWebSocketUrl } from '@/core/utils/url'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'

import { chatMessageAPI, chatRoomAPI } from '../api'
import {
  CHAT_MEMBER_PAGE_SIZE,
  CHAT_MESSAGE_EDIT_WINDOW_MINUTES,
  CHAT_MESSAGE_PAGE_SIZE,
  CHAT_SEND_ACK_TIMEOUT_MS,
  CHAT_WS_CLOSE_BANNED,
  CHAT_WS_CLOSE_PASSWORD_INCORRECT,
  CHAT_WS_CLOSE_PASSWORD_LOCKED,
  CHAT_WS_RECONNECT_BASE_DELAY_MS,
  CHAT_WS_RECONNECT_MAX_ATTEMPTS,
  CHAT_WS_RECONNECT_MAX_DELAY_MS,
  CHAT_WS_RECONNECTABLE_CLOSE_CODES,
} from '../constants'
import { consumePendingRoomPassword } from './pendingRoomPassword'
import type {
  ChatEvent,
  ChatMessagePatch,
  ChatMessageRead,
  ChatRoomDetailRead,
  ChatRoomMemberRead,
  ChatRoomOnlineCountChanged,
  ChatRoomUpdate,
} from '../types'

export type ChatConnectionState =
  | 'idle'
  | 'connecting'
  /** 已連線後意外斷線，退避等待或重連中；超過次數上限才進 closed */
  | 'reconnecting'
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
  isLoadingMoreMembers: Ref<boolean>
  isSubmittingEdit: Ref<boolean>
  isUpdatingRoom: Ref<boolean>
  isDeletingRoom: Ref<boolean>
  /** 操作時發現聊天室已不存在（例如設定暱稱回 404），view 應導回聊天室列表 */
  isRoomMissing: Ref<boolean>
  room: Ref<ChatRoomDetailRead | null>
  messages: Ref<ChatMessageRead[]>
  members: Ref<ChatRoomMemberRead[]>
  membersTotal: Ref<number>
  hasMoreMembers: ComputedRef<boolean>
  hasMoreHistory: Ref<boolean>
  newMessageTick: Ref<number>
  connectionState: Ref<ChatConnectionState>
  startConnecting: (password?: string) => Promise<void>
  loadOlderMessages: () => Promise<void>
  loadMoreMembers: () => Promise<void>
  /**
   * 送出新訊息。回傳 false 代表沒有送出（尚未連線或 socket 傳送失敗），呼叫端不應清空輸入；
   * 回傳 true 只代表已送到 WebSocket，後端確認（message_ack）才算成功：被拒絕（發言太快、尚未設定暱稱）、
   * 逾時或連線中斷時呼叫 onFailed(content)，讓呼叫端把內容還原到輸入框。
   */
  sendMessage: (content: string, onFailed: (content: string) => void) => boolean
  updateMessage: (messageId: number, content: string) => Promise<boolean>
  deleteMessage: (messageId: number) => Promise<void>
  updateRoom: (data: ChatRoomUpdate) => Promise<boolean>
  deleteRoom: () => Promise<boolean>
  setDisplayName: (displayName: string) => Promise<boolean>
  kickMember: (userId: number) => Promise<void>
  unbanMember: (userId: number) => Promise<void>
  isOwnMessage: (message: ChatMessageRead) => boolean
  canEditMessage: (message: ChatMessageRead) => boolean
  canDeleteMessage: (message: ChatMessageRead) => boolean
  /** 房主或 Admin：可編輯房間、踢人／解封（後端兩者權限相同） */
  canManageRoom: ComputedRef<boolean>
}

export function useChatRoom(roomId: number): UseChatRoomReturn {
  const authStore = useAuthStore()

  const isLoadingRoom = ref(true)
  const isLoadingMessages = ref(false)
  const isLoadingOlder = ref(false)
  const isSettingName = ref(false)
  const isLoadingMembers = ref(false)
  const isLoadingMoreMembers = ref(false)
  const isSubmittingEdit = ref(false)
  const isUpdatingRoom = ref(false)
  const isDeletingRoom = ref(false)
  const isRoomMissing = ref(false)

  const room = ref<ChatRoomDetailRead | null>(null)
  const messages = ref<ChatMessageRead[]>([])
  const members = ref<ChatRoomMemberRead[]>([])
  const membersTotal = ref(0)
  // 已載入到第幾頁／後端共幾頁；member_list_changed 重新載入時會補齊到已展開的頁數
  const loadedMemberPages = ref(1)
  const memberTotalPages = ref(1)
  const hasMoreMembers = computed(() => loadedMemberPages.value < memberTotalPages.value)
  const hasMoreHistory = ref(true)
  const connectionState = ref<ChatConnectionState>('idle')
  /** 只在收到「即時新訊息」時遞增；跟 loadOlderMessages() 的陣列變動區分開，view 層只靠這個決定要不要自動捲到底 */
  const newMessageTick = ref(0)

  let socket: WebSocket | null = null
  // 重連用：密碼只留在記憶體（不持久化），重連時沿用；4002 時清除
  let lastPassword: string | undefined
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let reconnectAttempts = 0
  // 本次連線是否曾經 open：握手階段就失敗（Origin 不符等）不自動重連
  let hasEverOpened = false
  // 重連次數用盡進 closed 後為 true，回到前景時可再試一次
  let canResumeOnForeground = false
  // 已送出、尚未收到 message_ack 的訊息（key＝client_id）；收到 ack 才算成功，被拒絕／逾時／斷線就還原輸入
  const pendingSends = new Map<
    string,
    { content: string; onFailed: (content: string) => void; timer: ReturnType<typeof setTimeout> }
  >()
  // 確保「暱稱設定成功後補拉一次」只會在真正剛加入（第一次拿到暱稱）時觸發一次，
  // 之後修改暱稱、或 member_list_changed 之類的重新整理都不會重複觸發。
  let hasFetchedInitialRoomData = false
  // fetchRoom() 尚未回來、元件已卸載時不能再 connect()：onUnmounted 的 disconnect() 執行當下
  // socket 還沒被賦值，之後才連上的 WebSocket 永遠不會被關閉，會一直佔用「在線」名額直到逾時。
  const startConnectingGuard = useAsyncGuard()
  const membersGuard = useAsyncGuard()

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

  const probeSession = async (): Promise<boolean> => {
    try {
      const res = await chatRoomAPI.getById(roomId)
      return res.result
    } catch (error) {
      console.warn('[useChatRoom] 探測登入狀態失敗', error)
      return false
    }
  }

  // WS 握手只認 access Cookie，Cookie 自然過期就被 1008 拒絕；探測用的 REST 請求會順便換證，
  // 換證成功後得補連一次，否則聊天室會一直停在 closed。每次成功連線後才允許再補連。
  let hasRetriedAfterSessionProbe = false
  const sessionProbeGuard = useAsyncGuard()
  const reconnectAfterSessionProbe = async (): Promise<void> => {
    const probed = await sessionProbeGuard.run(probeSession)
    if (!probed.ok || !probed.value) return
    if (hasRetriedAfterSessionProbe || socket || connectionState.value !== 'closed') return
    hasRetriedAfterSessionProbe = true
    connect(lastPassword, true)
  }

  const fetchLatestMessages = async (): Promise<void> => {
    isLoadingMessages.value = true
    try {
      const res = await chatMessageAPI.list(roomId, { limit: CHAT_MESSAGE_PAGE_SIZE })
      if (res.result) {
        // 後端回傳依 id 由新到舊，畫面要由舊到新顯示，故 reverse
        const history = [...res.data].reverse()
        // 這支 REST 呼叫在等待回應期間，WS 仍持續運作：若同時段有其他成員的 message_created
        // 先透過 upsertMessage 進來，直接整批覆寫會把它蓋掉（後端保證
        // commit 先於 publish，即時收到的訊息之後一定也會出現在歷史查詢裡，所以用 id 去重合併
        // 即可，不需要另外處理「歷史裡有、即時沒有」的情況）。
        const historyIds = new Set(history.map((item) => item.id))
        const liveOnly = messages.value.filter((item) => !historyIds.has(item.id))
        messages.value = [...history, ...liveOnly].sort((a, b) => a.id - b.id)
        hasMoreHistory.value = res.data.length === CHAT_MESSAGE_PAGE_SIZE
        newMessageTick.value += 1 // 初次載入歷史訊息，view 層比照新訊息捲到底
      }
    } catch (error) {
      showComposableApiErrorToast(error, '載入歷史訊息失敗')
    } finally {
      isLoadingMessages.value = false
    }
  }

  // 成員改暱稱後，已載入的訊息仍帶舊 display_name（訊息列只在載入當下 JOIN 成員表）；
  // 成員清單重抓後以最新暱稱回填，只動清單裡找得到的成員（沒展開到的頁面維持原樣）
  const syncMessageDisplayNames = (): void => {
    const nameByUserId = new Map(
      members.value.map((member) => [member.user_id, member.display_name]),
    )
    for (const message of messages.value) {
      if (!nameByUserId.has(message.user_id)) continue
      const latest = nameByUserId.get(message.user_id) ?? null
      if (message.display_name !== latest) message.display_name = latest
    }
  }

  const fetchMembers = async (): Promise<void> => {
    isLoadingMembers.value = true
    let isLatestRequest = false
    try {
      const result = await membersGuard.run(async (isStale) => {
        // 從第 1 頁重抓到目前已展開的頁數，避免名單變動時把使用者已展開的頁面收回
        const pagesToLoad = loadedMemberPages.value
        const items: ChatRoomMemberRead[] = []
        let total = 0
        let totalPages = 1
        let loaded = 0
        for (let page = 1; page <= pagesToLoad; page++) {
          const res = await chatRoomAPI.listMembers(roomId, {
            page,
            per_page: CHAT_MEMBER_PAGE_SIZE,
          })
          if (!res.result) return null
          items.push(...res.data.items)
          total = res.data.total
          totalPages = res.data.total_pages
          loaded = page
          if (page >= totalPages || isStale()) break
        }
        return { items, total, totalPages, loaded }
      })
      isLatestRequest = result.ok
      if (!result.ok) return
      if (result.value) {
        members.value = result.value.items
        membersTotal.value = result.value.total
        memberTotalPages.value = result.value.totalPages
        loadedMemberPages.value = Math.max(1, result.value.loaded)
        syncMessageDisplayNames()
      }
    } catch (error) {
      // useAsyncGuard 只會把最新且仍掛載的請求錯誤重新拋出；過期請求不再回報。
      isLatestRequest = true
      showComposableApiErrorToast(error, '載入成員清單失敗')
    } finally {
      if (isLatestRequest) isLoadingMembers.value = false
    }
  }

  const loadMoreMembers = async (): Promise<void> => {
    if (!hasMoreMembers.value || isLoadingMembers.value || isLoadingMoreMembers.value) return
    isLoadingMoreMembers.value = true
    try {
      const nextPage = loadedMemberPages.value + 1
      // 與 fetchMembers 共用 guard：若期間收到 member_list_changed 重新載入，這次結果會被丟棄
      const result = await membersGuard.run(() =>
        chatRoomAPI.listMembers(roomId, { page: nextPage, per_page: CHAT_MEMBER_PAGE_SIZE }),
      )
      if (!result.ok || !result.value.result) return
      const knownIds = new Set(members.value.map((member) => member.user_id))
      members.value = [
        ...members.value,
        ...result.value.data.items.filter((member) => !knownIds.has(member.user_id)),
      ]
      membersTotal.value = result.value.data.total
      memberTotalPages.value = result.value.data.total_pages
      loadedMemberPages.value = nextPage
    } catch (error) {
      showComposableApiErrorToast(error, '載入更多成員失敗')
    } finally {
      isLoadingMoreMembers.value = false
    }
  }

  /** 收到後端的 joined 事件（authorize_and_join 已 commit）才拉歷史訊息／成員清單，見檔案開頭說明 */
  const fetchInitialRoomData = (): void => {
    if (hasFetchedInitialRoomData) return
    hasFetchedInitialRoomData = true
    void fetchLatestMessages()
    void fetchMembers()
  }

  const loadOlderMessages = async (): Promise<void> => {
    const oldest = messages.value[0]
    if (!hasMoreHistory.value || isLoadingOlder.value || !oldest) return
    isLoadingOlder.value = true
    try {
      const oldestId = oldest.id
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

  // 編輯／刪除都走 REST，自己的操作也會透過既有 WS 頻道廣播回來；兩個 handler 對同一份內容是冪等的，
  // updateMessage／deleteMessage 成功後直接套用 REST 結果，WS 回音再套一次也不會打架
  const handleMessageUpdated = (message: ChatMessageRead): void => {
    const index = messages.value.findIndex((item) => item.id === message.id)
    if (index === -1) return // 不在目前已載入範圍（例如尚未載入的更舊訊息），忽略
    messages.value[index] = message
  }

  const handleMessageDeleted = (patch: ChatMessagePatch): void => {
    const target = messages.value.find((item) => item.id === patch.id)
    if (!target) return
    target.content = patch.content
    target.is_deleted = patch.is_deleted
    target.updated_at = patch.updated_at
  }

  const settlePendingSend = (
    clientId: string,
  ): { content: string; onFailed: (content: string) => void } | null => {
    const pending = pendingSends.get(clientId)
    if (!pending) return null
    clearTimeout(pending.timer)
    pendingSends.delete(clientId)
    return pending
  }

  const failPendingSend = (clientId: string): void => {
    const pending = settlePendingSend(clientId)
    if (pending) pending.onFailed(pending.content)
  }

  /** 連線結束時尚未確認的訊息：無法得知是否已寫入，一律還原到輸入框讓使用者決定要不要重送 */
  const failAllPendingSends = (): void => {
    for (const clientId of [...pendingSends.keys()]) failPendingSend(clientId)
  }

  const discardAllPendingSends = (): void => {
    for (const pending of pendingSends.values()) clearTimeout(pending.timer)
    pendingSends.clear()
  }

  const handleRealtimeMessage = (raw: string): void => {
    let parsed: ChatEvent
    try {
      parsed = JSON.parse(raw) as ChatEvent
    } catch (error) {
      console.warn('[useChatRoom] 收到無法解析的即時訊息', error)
      return
    }
    if (parsed.event === 'joined') {
      reconnectAttempts = 0 // 確認真正加入成功才歸零，避免 accept 後立刻被關閉造成無限重連
      fetchInitialRoomData()
      return
    }
    if (parsed.event === 'message_created') {
      upsertMessage(parsed.data as ChatMessageRead)
      return
    }
    if (parsed.event === 'message_updated') {
      handleMessageUpdated(parsed.data as ChatMessageRead)
      return
    }
    if (parsed.event === 'message_deleted') {
      handleMessageDeleted(parsed.data as ChatMessagePatch)
      return
    }
    if (parsed.event === 'member_list_changed') {
      void fetchMembers()
      return
    }
    if (parsed.event === 'online_count_changed') {
      const data = parsed.data as ChatRoomOnlineCountChanged
      if (room.value) {
        room.value.online_count = data.online_count
        room.value.online_user_ids = data.online_user_ids
      }
      return
    }
    if (parsed.event === 'message_ack') {
      settlePendingSend((parsed.data as { client_id: string }).client_id)
      return
    }
    // 前後端部署不同步時可能收到不認識的事件，忽略即可，不能當成 error 跳出空白警告
    if (parsed.event !== 'error') {
      console.warn('[useChatRoom] 忽略未知的即時事件', parsed.event)
      return
    }
    // error 事件只提示、不中斷連線（例如發言太快、尚未設定暱稱）；帶 client_id 代表是某次送出被拒絕，
    // 把那次的內容還原給使用者，不讓剛打的字消失
    const errorData = parsed.data as { message: string; client_id?: string }
    ElMessage.warning(errorData.message)
    if (errorData.client_id) failPendingSend(errorData.client_id)
  }

  const clearReconnectTimer = (): void => {
    if (reconnectTimer === null) return
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }

  /** 拆掉現有 socket 的處理器並關閉，之後它遲到的事件不會再影響狀態（避免雙連線／重複送密碼） */
  const teardownSocket = (): void => {
    if (!socket) return
    socket.onopen = null
    socket.onmessage = null
    socket.onerror = null
    socket.onclose = null
    socket.close(1000)
    socket = null
  }

  const scheduleReconnect = (): void => {
    if (reconnectAttempts >= CHAT_WS_RECONNECT_MAX_ATTEMPTS) {
      connectionState.value = 'closed'
      canResumeOnForeground = true
      ElMessage.info('已離開聊天室')
      return
    }
    const delay = Math.min(
      CHAT_WS_RECONNECT_BASE_DELAY_MS * 2 ** reconnectAttempts,
      CHAT_WS_RECONNECT_MAX_DELAY_MS,
    )
    reconnectAttempts += 1
    connectionState.value = 'reconnecting'
    clearReconnectTimer()
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      connect(lastPassword, true)
    }, delay)
  }

  /** App 回到前景：退避等待中就立刻重連；次數用盡後的 closed 再試一次（不重置次數上限） */
  const handleVisibilityChange = (): void => {
    if (document.visibilityState !== 'visible') return
    if (reconnectTimer !== null) {
      clearReconnectTimer()
      connect(lastPassword, true)
    } else if (connectionState.value === 'closed' && canResumeOnForeground && !socket) {
      connect(lastPassword, true)
    }
  }

  const connect = (password?: string, isReconnect = false): void => {
    clearReconnectTimer()
    if (socket) {
      teardownSocket()
      failAllPendingSends()
    }
    canResumeOnForeground = false
    if (!isReconnect) {
      reconnectAttempts = 0
      hasEverOpened = false
      lastPassword = password
    } else {
      // 重連後的 joined 事件要重新拉歷史訊息與成員（upsertMessage／fetchLatestMessages 以 id 去重）
      hasFetchedInitialRoomData = false
    }
    connectionState.value = isReconnect ? 'reconnecting' : 'connecting'
    // 密碼放在 WS URL query string：瀏覽器原生 WebSocket API 不支援自訂 header，沒有其他管道
    // 能在 handshake 階段夾帶密碼。已知風險並刻意接受，不在這個 release 重新設計協議（會牽動
    // 後端同步改動）：後端已針對 origin server access log 曝光面用 nginx no_query log format
    // 緩解；瀏覽器連線紀錄（history）、上游/中介層可能留下的存取紀錄等其他管道則尚未處理。
    // 完整決策紀錄見後端 repo 的 docs/decisions/known-design-decisions.md 對應條目。
    const query = password ? `?password=${encodeURIComponent(password)}` : ''
    socket = new WebSocket(buildWebSocketUrl(`/v1/chat/rooms/${roomId}/ws${query}`))

    socket.onopen = () => {
      hasEverOpened = true
      hasRetriedAfterSessionProbe = false
      connectionState.value = 'open'
      // 歷史訊息／成員清單改成收到 joined 事件才拉，見檔案開頭說明；onopen 只負責畫面狀態切換。
    }
    socket.onmessage = (event: MessageEvent<string>) => handleRealtimeMessage(event.data)
    socket.onerror = () => {
      console.warn('[useChatRoom] WebSocket 連線發生錯誤')
    }
    socket.onclose = (event: CloseEvent) => {
      socket = null
      const wasConnecting = connectionState.value === 'connecting'
      failAllPendingSends()

      if (event.code === CHAT_WS_CLOSE_BANNED) {
        connectionState.value = 'banned'
        ElMessage.error('您已被移出此聊天室')
      } else if (event.code === CHAT_WS_CLOSE_PASSWORD_INCORRECT) {
        lastPassword = undefined
        connectionState.value = 'password_required'
        ElMessage.error('密碼錯誤')
      } else if (event.code === CHAT_WS_CLOSE_PASSWORD_LOCKED) {
        // 密碼錯誤次數過多被暫時鎖定：不回到 password_required（那會立刻再彈出密碼對話框，
        // 邀請使用者做注定被拒絕的嘗試），改為 closed，等鎖定解除後使用者自行重新進房
        connectionState.value = 'closed'
        ElMessage.error('密碼錯誤次數過多，請 15 分鐘後再試')
      } else if (event.code === 1008) {
        connectionState.value = wasConnecting ? 'password_required' : 'closed'
        ElMessage.error('無法連線到此聊天室')
        // 已連線後被 1008 關閉，可能是閒置重驗時 token 已被撤銷（登出／權限變更）；
        // 打一次需登入的 API，讓 request 攔截器在登入失效時導回登入頁
        if (!wasConnecting) void reconnectAfterSessionProbe()
      } else if (event.code === 1013) {
        connectionState.value = 'closed'
        ElMessage.warning('連線人數已滿或操作過於頻繁，請稍後再試')
      } else if (event.code === 1001) {
        connectionState.value = 'closed'
        ElMessage.info('此聊天室已被房主刪除')
      } else if (
        CHAT_WS_RECONNECTABLE_CLOSE_CODES.has(event.code) &&
        !wasConnecting &&
        hasEverOpened
      ) {
        scheduleReconnect()
      } else {
        connectionState.value = 'closed'
        if (event.code !== 1000 && !wasConnecting) {
          ElMessage.info('已離開聊天室')
        } else if (event.code !== 1000 && wasConnecting) {
          // 握手被拒（例如 Origin 不符）或網路中斷時瀏覽器只給 1006，沒有自訂關閉碼
          ElMessage.error('無法連線到聊天室，請稍後再試')
        }
      }
    }
  }

  /** 只在元件卸載（使用者離開聊天室）時呼叫。先拆掉事件處理，避免之後才到的關閉／訊息事件在
   *  別的頁面上跳提示；帶 1000 正常關閉——不帶代碼時後端 websockets 會原樣回傳空的關閉訊框，
   *  瀏覽器收到的是 1005，會被上面的 onclose 當成非正常關閉。後端不看關閉代碼，清理流程不變。 */
  const disconnect = (): void => {
    // 使用者離開頁面：輸入框已不存在，不需要還原，只清掉計時器
    discardAllPendingSends()
    clearReconnectTimer()
    if (!socket) return
    socket.onclose = null
    socket.onmessage = null
    socket.close(1000)
    socket = null
  }

  const canManageRoom = computed(() => Boolean(room.value?.is_owner) || authStore.isAdmin)

  const startConnecting = async (password?: string): Promise<void> => {
    const result = await startConnectingGuard.run(() => fetchRoom())
    if (!result.ok) return
    const ok = result.value
    if (!ok || !room.value) return
    if (room.value.is_banned) {
      connectionState.value = 'banned'
      return
    }
    // 房主與 Admin 後端免密碼（authorize_and_join 的 is_privileged），不彈密碼對話框
    if (!room.value.is_public && !password && !canManageRoom.value) {
      connectionState.value = 'password_required'
      return
    }
    connect(password)
  }

  const sendMessage = (content: string, onFailed: (content: string) => void): boolean => {
    if (!socket || connectionState.value !== 'open') {
      ElMessage.warning('尚未連線，無法送出訊息')
      return false
    }
    const clientId = crypto.randomUUID()
    try {
      socket.send(JSON.stringify({ content, client_id: clientId }))
    } catch (error) {
      console.warn('[useChatRoom] WebSocket 送出失敗', error)
      ElMessage.error('訊息送出失敗，請稍後再試')
      return false
    }
    const timer = setTimeout(() => {
      if (!pendingSends.has(clientId)) return
      ElMessage.warning('訊息送出後沒有收到確認，內容已還原，請確認連線後重送')
      failPendingSend(clientId)
    }, CHAT_SEND_ACK_TIMEOUT_MS)
    pendingSends.set(clientId, { content, onFailed, timer })
    return true
  }

  const updateMessage = async (messageId: number, content: string): Promise<boolean> => {
    isSubmittingEdit.value = true
    try {
      const res = await chatMessageAPI.update(roomId, messageId, { content })
      if (!res.result) {
        ElMessage.error(res.message || '修改失敗')
        return false
      }
      // 直接套用 PATCH 回傳的最新版本，不只靠 WS 回音（WS 斷線時畫面才不會停在舊內容）
      handleMessageUpdated(res.data)
      ElMessage.success('修改成功')
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '修改失敗')
      return false
    } finally {
      isSubmittingEdit.value = false
    }
  }

  const deleteMessage = async (messageId: number): Promise<void> => {
    await confirmAndDelete(
      async () => {
        const res = await chatMessageAPI.delete(roomId, messageId)
        if (!res.result) {
          ElMessage.error(res.message || '刪除失敗')
          return false
        }
        // 後端只回 true，沒有訊息本體；比照 message_deleted 事件的內容（軟刪除）直接套到本機，
        // 不依賴 WS 回音（WS 之後送達同樣的 patch 是冪等的）
        handleMessageDeleted({
          id: messageId,
          room_id: roomId,
          content: null,
          is_deleted: true,
          updated_at: new Date().toISOString(),
        })
        return true
      },
      {
        message: '確定要刪除這則訊息嗎？',
        successMessage: '已刪除訊息',
      },
    )
  }

  const updateRoom = async (data: ChatRoomUpdate): Promise<boolean> => {
    isUpdatingRoom.value = true
    try {
      const res = await chatRoomAPI.update(roomId, data)
      if (!res.result) {
        ElMessage.error(res.message || '修改房間設定失敗')
        return false
      }
      if (data.name && room.value) room.value.name = data.name
      ElMessage.success('房間設定已更新')
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '修改房間設定失敗')
      return false
    } finally {
      isUpdatingRoom.value = false
    }
  }

  // 僅房主可刪除聊天室（EditRoomDialog 本身已只在 room.is_owner 時掛載），刪除後由呼叫端
  // （ChatRoomView）沿用 goBack() 導回聊天室列表，不在此另外處理導頁
  const deleteRoom = async (): Promise<boolean> => {
    isDeletingRoom.value = true
    try {
      return await confirmAndDelete(
        async () => {
          const res = await chatRoomAPI.delete(roomId)
          if (!res.result) {
            ElMessage.error(res.message || '刪除聊天室失敗')
            return false
          }
          return true
        },
        {
          title: '刪除聊天室確認',
          message: '確定要刪除此聊天室嗎？刪除後所有訊息與成員紀錄都會一併移除，且無法復原。',
          successMessage: '聊天室已刪除',
          messageBoxOptions: { confirmButtonText: '刪除聊天室' },
        },
      )
    } finally {
      isDeletingRoom.value = false
    }
  }

  const setDisplayName = async (input: string): Promise<boolean> => {
    const displayName = input.trim()
    if (!displayName) {
      ElMessage.warning('請輸入暱稱')
      return false
    }
    isSettingName.value = true
    try {
      const res = await chatRoomAPI.setDisplayName(roomId, { display_name: displayName })
      if (!res.result) {
        ElMessage.error(res.message || '設定暱稱失敗')
        return false
      }
      if (room.value) room.value.my_display_name = displayName
      // 正常情況下 joined 事件早就觸發過補拉了（設定暱稱這個操作本身需要人工互動，
      // 一定晚於 WS joined 事件抵達）；這裡只是防禦性保底，避免極端情況下 WS 訊息遺失。
      fetchInitialRoomData()
      ElMessage.success('暱稱設定成功')
      return true
    } catch (error) {
      if (error instanceof AppError && error.status === 404) {
        ElMessage.error('聊天室已不存在')
        isRoomMissing.value = true
      } else {
        showComposableApiErrorToast(error, '設定暱稱失敗')
      }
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
          ElMessage.error(res.message || '封鎖成員失敗')
          return false
        }
        return true
      },
      {
        message:
          '確定要封鎖此成員嗎？封鎖後對方無法再加入這個聊天室，你可以隨時在「已封鎖成員」解除封鎖。',
        successMessage: '已封鎖成員',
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

  // 房主／admin 可代刪不當發言（不限時間），對齊後端 is_privileged 判斷
  const isPrivilegedMember = (): boolean => canManageRoom.value

  const canEditMessage = (message: ChatMessageRead): boolean => {
    if (message.is_deleted || !isOwnMessage(message)) return false
    const windowMs = CHAT_MESSAGE_EDIT_WINDOW_MINUTES * 60 * 1000
    return Date.now() - new Date(message.created_at).getTime() <= windowMs
  }

  const canDeleteMessage = (message: ChatMessageRead): boolean => {
    if (message.is_deleted) return false
    return isOwnMessage(message) || isPrivilegedMember()
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', handleVisibilityChange)
    void startConnecting(consumePendingRoomPassword(roomId))
  })

  onUnmounted(() => {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    disconnect()
  })

  return {
    isLoadingRoom,
    isLoadingMessages,
    isLoadingOlder,
    isSettingName,
    isLoadingMembers,
    isLoadingMoreMembers,
    isSubmittingEdit,
    isUpdatingRoom,
    isDeletingRoom,
    isRoomMissing,
    room,
    messages,
    members,
    membersTotal,
    hasMoreMembers,
    hasMoreHistory,
    newMessageTick,
    connectionState,
    startConnecting,
    loadOlderMessages,
    loadMoreMembers,
    sendMessage,
    updateMessage,
    deleteMessage,
    updateRoom,
    deleteRoom,
    setDisplayName,
    kickMember,
    unbanMember,
    isOwnMessage,
    canEditMessage,
    canDeleteMessage,
    canManageRoom,
  }
}
