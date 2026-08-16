<script setup lang="ts">
import CommentForm from './CommentForm.vue'
import CommentItem from './CommentItem.vue'
import type { CommentThreadRead } from '../types'

const props = withDefaults(
  defineProps<{
    thread: CommentThreadRead
    isMine: (commentId: number) => boolean
    isSubmitting?: boolean
    onUpdate: (commentId: number, content: string) => Promise<boolean>
    onReply: (parentCommentId: number, content: string, isAnonymous: boolean) => Promise<boolean>
  }>(),
  {
    isSubmitting: false,
  },
)

const emit = defineEmits<{
  (e: 'delete', commentId: number): void
}>()

const authStore = useAuthStore()
const router = useRouter()

const showReplyForm = ref(false)

const toggleReplyForm = (): void => {
  showReplyForm.value = !showReplyForm.value
}

const submitReply = async (payload: {
  content: string
  isAnonymous: boolean
}): Promise<boolean> => {
  const success = await props.onReply(props.thread.comment.id, payload.content, payload.isAnonymous)
  if (success) showReplyForm.value = false
  return success
}

const goToLogin = (): void => {
  void router.push({ name: 'Login' })
}
</script>

<template>
  <div class="py-4 border-b border-gray-100 dark:border-zinc-800 last:border-b-0">
    <CommentItem
      :comment="thread.comment"
      :is-own="isMine(thread.comment.id)"
      :is-submitting="isSubmitting"
      :on-update="(content) => onUpdate(thread.comment.id, content)"
      @delete="emit('delete', thread.comment.id)"
    />

    <div v-if="!thread.comment.is_deleted" class="mt-2 ml-11">
      <template v-if="authStore.isLoggedIn">
        <button
          v-if="!showReplyForm"
          type="button"
          class="text-xs text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400"
          @click="toggleReplyForm"
        >
          回覆
        </button>
        <CommentForm
          v-else
          mode="reply"
          :is-submitting="isSubmitting"
          :on-submit="submitReply"
          @cancel="showReplyForm = false"
        />
      </template>
      <button
        v-else
        type="button"
        class="text-xs text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400"
        @click="goToLogin"
      >
        登入後即可回覆
      </button>
    </div>

    <div v-if="thread.replies.length" class="mt-4 ml-11 space-y-4">
      <CommentItem
        v-for="reply in thread.replies"
        :key="reply.id"
        :comment="reply"
        :is-own="isMine(reply.id)"
        :is-submitting="isSubmitting"
        :on-update="(content) => onUpdate(reply.id, content)"
        @delete="emit('delete', reply.id)"
      />
    </div>
  </div>
</template>
