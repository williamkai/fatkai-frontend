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

export function useNoteComments(noteId: number): UseNoteCommentsReturn {
  const authStore = useAuthStore()

  const isLoading = ref(false)
  const isSubmitting = ref(false)
  const threads = ref([]) as Ref<CommentThreadRead[]>
  const total = ref(0)
  const page = ref(1)
  const myCommentIds = ref<Set<number>>(new Set())
  let socket: WebSocket | null = null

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
    try {
      const [listRes] = await Promise.all([
        commentAPI.list(noteId, { page: page.value, per_page: COMMENT_PAGE_SIZE }),
        fetchMyCommentIds(),
      ])
      if (listRes.result) {
        threads.value = listRes.data.items
        total.value = listRes.data.total
      }
    } catch (error) {
      threads.value = []
      total.value = 0
      showComposableApiErrorToast(error, '載入留言失敗')
    } finally {
      isLoading.value = false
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

  const handleRealtimeMessage = (raw: string): void => {
    let parsed: CommentEvent
    try {
      parsed = JSON.parse(raw) as CommentEvent
    } catch (error) {
      console.warn('[useNoteComments] 收到無法解析的即時訊息', error)
      return
    }
    if (parsed.event === 'comment_created') {
      handleCreated(parsed.data as CommentRead)
    } else {
      handlePatch(parsed.data as CommentPatch)
    }
  }

  const connectRealtime = (): void => {
    socket = new WebSocket(buildWebSocketUrl(`/v1/notes/${noteId}/ws`))
    socket.onmessage = (event: MessageEvent<string>) => handleRealtimeMessage(event.data)
    socket.onerror = () => {
      // 即時更新是錦上添花的次要功能，斷線不影響既有的分頁/建立/編輯/刪除流程，安靜降級即可。
      console.warn('[useNoteComments] WebSocket 連線發生錯誤，即時更新暫時無法使用')
    }
  }

  const disconnectRealtime = (): void => {
    socket?.close()
    socket = null
  }

  onMounted(() => {
    void fetchComments()
    connectRealtime()
  })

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
