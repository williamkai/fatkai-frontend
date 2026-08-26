<script setup lang="ts">
import { useNoteComments } from '../composables/useNoteComments'
import { COMMENT_PAGE_SIZE } from '../constants/comment'
import CommentForm from './CommentForm.vue'
import CommentThread from './CommentThread.vue'

const props = defineProps<{
  noteId: number
}>()

const authStore = useAuthStore()
const router = useRouter()

// useNoteComments(noteId) 在自己的 onMounted/onUnmounted 裡包辦了 WebSocket 連線的
// 建立與關閉（見 useNoteComments.ts 的「即時推播」區塊），這個元件完全不知道 WS 存在，
// 只是把 threads/total 這些已經被即時更新過的 state 拿來 render，兩者透過 composable 解耦。
const {
  isLoading,
  isSubmitting,
  threads,
  total,
  page,
  changePage,
  createComment,
  updateComment,
  deleteComment,
  isMine,
} = useNoteComments(props.noteId)

const handleCreate = (payload: { content: string; isAnonymous: boolean }): Promise<boolean> => {
  return createComment({ content: payload.content, is_anonymous: payload.isAnonymous })
}

const handleReply = (
  parentCommentId: number,
  content: string,
  isAnonymous: boolean,
): Promise<boolean> => {
  return createComment({ content, is_anonymous: isAnonymous, parent_comment_id: parentCommentId })
}

const handleUpdate = (commentId: number, content: string): Promise<boolean> => {
  return updateComment(commentId, { content })
}

const handleDelete = (commentId: number): void => {
  void deleteComment(commentId)
}

const goToLogin = (): void => {
  void router.push({ name: 'Login' })
}
</script>

<template>
  <section class="mt-10">
    <h2 class="text-lg font-bold text-gray-900 dark:text-white mb-4">留言 ({{ total }})</h2>

    <div v-if="authStore.isLoggedIn" class="mb-6">
      <CommentForm mode="create" :is-submitting="isSubmitting" :on-submit="handleCreate" />
    </div>
    <div
      v-else
      class="mb-6 text-sm text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-zinc-800 rounded-lg px-4 py-3"
    >
      <button type="button" class="text-indigo-600 hover:underline font-bold" @click="goToLogin">
        登入
      </button>
      後即可留言
    </div>

    <div class="relative min-h-20">
      <BaseLoading :active="isLoading" />

      <BaseEmptyState
        v-if="!isLoading && threads.length === 0"
        title="還沒有留言"
        description="成為第一個留言的人"
      />

      <div v-else>
        <CommentThread
          v-for="thread in threads"
          :key="thread.comment.id"
          :thread="thread"
          :is-mine="isMine"
          :is-submitting="isSubmitting"
          :on-update="handleUpdate"
          :on-reply="handleReply"
          @delete="handleDelete"
        />
      </div>

      <BasePagination
        :total="total"
        :page-size="COMMENT_PAGE_SIZE"
        :current-page="page"
        @change="changePage"
      />
    </div>
  </section>
</template>
