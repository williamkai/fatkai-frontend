/**
 * 單篇公開筆記的留言區狀態：分頁列表、mine 判斷、建立／編輯／刪除。
 * 非標準 useBaseList 列表（頂層留言巢狀回覆、delete 需要 note_id），依 AGENTS.md
 * 「Complex non-list logic」規則採自訂 composable。
 */
import type { Ref } from 'vue'

import { buildWebSocketUrl } from '@/core/utils/url'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'

import { commentAPI } from '../api'
import { COMMENT_PAGE_SIZE } from '../constants/comment'
import type {
  CommentCreate,
  CommentEvent,
  CommentPatch,
  CommentRead,
  CommentThreadRead,
  CommentUpdate,
} from '../types'

export interface UseNoteCommentsReturn {
  isLoading: Ref<boolean>
  isSubmitting: Ref<boolean>
  threads: Ref<CommentThreadRead[]>
  total: Ref<number>
  page: Ref<number>
  fetchComments: () => Promise<void>
  changePage: (p: number) => void
  createComment: (data: CommentCreate) => Promise<boolean>
  updateComment: (commentId: number, data: CommentUpdate) => Promise<boolean>
  deleteComment: (commentId: number) => Promise<void>
  isMine: (commentId: number) => boolean
}

/** snapshot 被即時事件打斷時最多重抓幾次，超過就接受當次結果 */
const MAX_SNAPSHOT_RETRIES = 3

export function useNoteComments(noteId: number): UseNoteCommentsReturn {
  const authStore = useAuthStore()

  const isLoading = ref(false)
  const isSubmitting = ref(false)
  const threads = ref([]) as Ref<CommentThreadRead[]>
  const total = ref(0)
  const page = ref(1)
  const myCommentIds = ref<Set<number>>(new Set())
  let socket: WebSocket | null = null
  const guard = useAsyncGuard()
  /** 已處理的即時事件數；REST snapshot 發出前後比對，判斷 snapshot 是否可能已過期（L-090） */
  let realtimeEventCount = 0

  const fetchMyCommentIds = async (): Promise<void> => {
    if (!authStore.isLoggedIn) {
      myCommentIds.value = new Set()
      return
    }
    try {
      const res = await commentAPI.mine(noteId)
      myCommentIds.value = res.result ? new Set(res.data) : new Set()
    } catch (error) {
      // 不影響留言瀏覽的次要資訊：安靜降級為「暫時看不到自己的編輯／刪除按鈕」，只留除錯紀錄。
      console.warn('[useNoteComments] 取得自己的留言 id 清單失敗', error)
      myCommentIds.value = new Set()
    }
  }

  const fetchComments = async (): Promise<void> => {
    isLoading.value = true
    // 是否仍是最新一次 fetchComments() 呼叫；快速連續切換分頁時，較舊那次的回應即使晚到也不會
    // 覆寫較新那次已經套用的 threads/total，比照 useAnalyticsDiet.ts 等既有 useAsyncGuard 用法。
    let current = true
    try {
      for (let attempt = 0; attempt <= MAX_SNAPSHOT_RETRIES; attempt += 1) {
        const eventsAtStart = realtimeEventCount
        const result = await guard.run(() =>
          Promise.all([
            commentAPI.list(noteId, { page: page.value, per_page: COMMENT_PAGE_SIZE }),
            fetchMyCommentIds(),
          ]),
        )
        current = result.ok
        if (!result.ok) return
        // 等待 snapshot 期間又收到即時事件：這份 snapshot 可能早於事件、套用會把事件造成的變更蓋回舊狀態
        // （WS 事件已直接改過 threads，L-090）。丟棄並重抓；連續被事件打斷超過上限才接受，避免忙碌房間永遠載不出來。
        if (realtimeEventCount !== eventsAtStart && attempt < MAX_SNAPSHOT_RETRIES) continue
        const [listRes] = result.value
        if (listRes.result) {
          threads.value = listRes.data.items
          total.value = listRes.data.total
        }
        return
      }
    } catch (error) {
      threads.value = []
      total.value = 0
      showComposableApiErrorToast(error, '載入留言失敗')
    } finally {
      if (current) {
        isLoading.value = false
      }
    }
  }

  const changePage = (p: number): void => {
    page.value = p
    void fetchComments()
  }

  const createComment = async (data: CommentCreate): Promise<boolean> => {
    isSubmitting.value = true
    try {
      const res = await commentAPI.create(noteId, data)
      if (!res.result) {
        ElMessage.error(res.message || '留言失敗')
        return false
      }
      ElMessage.success(data.parent_comment_id ? '回覆成功' : '留言成功')
      // 頂層留言依建立時間由舊到新排序，新留言會落在最後一頁；回覆則掛在目前頁面已顯示的頂層留言下，不需跳頁。
      if (!data.parent_comment_id) {
        page.value = Math.max(1, Math.ceil((total.value + 1) / COMMENT_PAGE_SIZE))
      }
      await fetchComments()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '留言失敗')
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  const updateComment = async (commentId: number, data: CommentUpdate): Promise<boolean> => {
    isSubmitting.value = true
    try {
      const res = await commentAPI.update(noteId, commentId, data)
      if (!res.result) {
        ElMessage.error(res.message || '修改失敗')
        return false
      }
      ElMessage.success('修改成功')
      await fetchComments()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '修改失敗')
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  const deleteComment = async (commentId: number): Promise<void> => {
    await confirmAndDelete(
      async () => {
        const res = await commentAPI.delete(noteId, commentId)
        if (!res.result) {
          ElMessage.error(res.message || '刪除失敗')
          return false
        }
        return true
      },
      {
        message: '確定要刪除這則留言嗎？',
        afterSuccess: () => fetchComments(),
      },
    )
  }

  const isMine = (commentId: number): boolean => myCommentIds.value.has(commentId)

  // ── 即時推播（WebSocket）───────────────────────────────────────────────
  // 這一整段跟上面的 fetchComments／createComment／updateComment／deleteComment 是兩條獨立路徑：
  // 上面全部是一般 REST API（fetch 拿列表、POST/PATCH/DELETE 寫入），這裡才是 WebSocket。
  // 留言的「寫入」永遠透過 REST API 完成；WS 只負責「別人寫入之後，即時通知我畫面要更新」，
  // 對應後端 note_comment_ws.py 這支 WS endpoint 本身也完全不處理留言內容的寫入，是同一套設計。
  //
  // 頂層留言只在目前正處於最後一頁時插入畫面（比照 createComment 導頁到最後一頁的邏輯），
  // 否則只更新 total；不在目前頁面的留言不需要、也不該插入。
  const isLastPage = (): boolean =>
    page.value >= Math.max(1, Math.ceil(total.value / COMMENT_PAGE_SIZE))

  const findThread = (commentId: number): CommentThreadRead | undefined =>
    threads.value.find((thread) => thread.comment.id === commentId)

  const findReply = (commentId: number): CommentRead | undefined => {
    for (const thread of threads.value) {
      const reply = thread.replies.find((item) => item.id === commentId)
      if (reply) return reply
    }
    return undefined
  }

  // comment_created 也會廣播給發文者自己；createComment 已透過 fetchComments 拿到最新狀態，
  // 這裡用「id 是否已存在」判斷是否為自己剛送出的留言，避免重複插入。
  const handleCreated = (comment: CommentRead): void => {
    if (findThread(comment.id) || findReply(comment.id)) return

    if (comment.parent_comment_id === null) {
      const shouldInsert = isLastPage()
      total.value += 1
      if (shouldInsert) {
        threads.value.push({ comment, replies: [] })
      }
      return
    }

    const parentThread = findThread(comment.parent_comment_id)
    if (!parentThread) return // 父留言不在目前頁面，看不到就不用處理
    parentThread.replies.push(comment)
  }

  const handlePatch = (patch: CommentPatch): void => {
    const target = findThread(patch.id)?.comment ?? findReply(patch.id)
    if (!target) return // 不在目前頁面，忽略
    target.content = patch.content
    target.is_deleted = patch.is_deleted
    target.updated_at = patch.updated_at
  }

  // 這支 function 就是後端 WS 訊息真正被「消費」的地方：後端 publish_event() 送出的
  // {"event": "...", "data": {...}} 這個信封，經過 Redis pub/sub → RealtimeSubscriber →
  // ConnectionManager.broadcast_local() 之後，原封不動變成這裡 event.data 收到的字串。
  const handleRealtimeMessage = (raw: string): void => {
    let parsed: CommentEvent
    try {
      // raw 是純字串，後端只保證它是合法 JSON、格式符合 CommentEvent，這裡仍要 try/catch，
      // 因為 WS 傳輸本身不像 REST 有 Pydantic 在後端就擋掉格式錯誤，前端要自己防禦。
      parsed = JSON.parse(raw) as CommentEvent
    } catch (error) {
      console.warn('[useNoteComments] 收到無法解析的即時訊息', error)
      return
    }
    realtimeEventCount += 1
    // event 值對應後端 CommentEventType 的三個字串；comment_created 帶完整 CommentRead，
    // comment_updated／comment_deleted 只帶局部異動的 CommentPatch（見 types/index.ts）。
    if (parsed.event === 'comment_created') {
      handleCreated(parsed.data as CommentRead)
    } else {
      handlePatch(parsed.data as CommentPatch)
    }
  }

  // 前端主動發起 WS 連線的地方：對應後端 note_comment_ws.py 的 Step 1（accept 握手）。
  // 這裡建立連線之後不會主動送任何內容給後端（沒有 socket.send(...)），純粹只等後端推播；
  // 後端那支 endpoint 的 receive_text() 迴圈也印證了這件事——它只是把連線卡住等斷線，
  // 不期待、也不處理前端傳來的任何訊息內容。
  const connectRealtime = (): void => {
    socket = new WebSocket(buildWebSocketUrl(`/v1/notes/${noteId}/ws`))
    socket.onmessage = (event: MessageEvent<string>) => handleRealtimeMessage(event.data)
    socket.onerror = () => {
      // 即時更新是錦上添花的次要功能，斷線不影響既有的分頁/建立/編輯/刪除流程，安靜降級即可。
      // 其他關閉碼（rate limit 1013 等）無法區分「正常關閉」跟「被拒絕連線」，統一安靜降級。
      console.warn('[useNoteComments] WebSocket 連線發生錯誤，即時更新暫時無法使用')
    }
    // 後端在筆記轉私人／下架／刪除（或筆記不存在、不可留言）時以 1008 關閉連線；
    // 其餘關閉碼維持安靜降級。
    socket.onclose = (event: CloseEvent) => {
      if (event.code !== 1008) return
      if (socket) {
        socket.onmessage = null
        socket = null
      }
      ElMessage.info('此筆記已不再公開')
    }
  }

  const disconnectRealtime = (): void => {
    if (socket) socket.onclose = null // 主動關閉不需要 onclose 的提示
    socket?.close()
    socket = null
  }

  // 元件掛載時同時做兩件事：fetchComments() 拿目前的留言列表（REST，一次性），
  // connectRealtime() 開始監聽之後的變化（WS，持續性）；兩者互不依賴、平行執行。
  onMounted(() => {
    void fetchComments()
    connectRealtime()
  })

  // 元件卸載（使用者離開這篇筆記頁面）時務必關閉連線，否則背景會留著一條沒人用的 WS，
  // 也會讓後端 hub 的連線清單/計數一直卡著這條，直到後端偵測到斷線才會清掉。
  onUnmounted(() => {
    disconnectRealtime()
  })

  return {
    isLoading,
    isSubmitting,
    threads,
    total,
    page,
    fetchComments,
    changePage,
    createComment,
    updateComment,
    deleteComment,
    isMine,
  }
}
