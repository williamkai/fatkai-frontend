/**
 * 單篇公開筆記的留言區狀態：分頁列表、mine 判斷、建立／編輯／刪除。
 * 非標準 useBaseList 列表（頂層留言巢狀回覆、delete 需要 note_id），依 AGENTS.md
 * 「Complex non-list logic」規則採自訂 composable。
 */
import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'

import { commentAPI } from '../api'
import { COMMENT_PAGE_SIZE } from '../constants/comment'
import type { CommentCreate, CommentThreadRead, CommentUpdate } from '../types'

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

  onMounted(() => {
    void fetchComments()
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
