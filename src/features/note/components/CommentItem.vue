<script setup lang="ts">
import { formatUtcIsoToLocalHm, formatUtcIsoToLocalYmd } from '@/core/utils/date'
import CommentForm from './CommentForm.vue'
import type { CommentRead } from '../types'

const props = withDefaults(
  defineProps<{
    comment: CommentRead
    isOwn: boolean
    isSubmitting?: boolean
    onUpdate: (content: string) => Promise<boolean>
  }>(),
  {
    isSubmitting: false,
  },
)

const emit = defineEmits<{
  (e: 'delete'): void
}>()

const isEditing = ref(false)

const displayName = computed((): string => {
  if (props.comment.is_anonymous) return '匿名使用者'
  return props.comment.author_nickname || '未設定暱稱'
})

const displayTime = computed((): string => {
  const ymd = formatUtcIsoToLocalYmd(props.comment.created_at)
  const hm = formatUtcIsoToLocalHm(props.comment.created_at)
  return ymd ? `${ymd} ${hm}` : ''
})

const isEdited = computed((): boolean => {
  return !props.comment.is_deleted && props.comment.updated_at !== props.comment.created_at
})

const displayUpdatedTime = computed((): string => {
  const ymd = formatUtcIsoToLocalYmd(props.comment.updated_at)
  const hm = formatUtcIsoToLocalHm(props.comment.updated_at)
  return ymd ? `${ymd} ${hm}` : ''
})

const startEdit = (): void => {
  isEditing.value = true
}

const cancelEdit = (): void => {
  isEditing.value = false
}

const submitEdit = async (payload: { content: string }): Promise<boolean> => {
  const success = await props.onUpdate(payload.content)
  if (success) isEditing.value = false
  return success
}
</script>

<template>
  <div class="flex gap-3">
    <div
      class="shrink-0 w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 flex items-center justify-center text-sm font-bold"
    >
      {{ displayName.charAt(0).toUpperCase() }}
    </div>

    <div class="flex-1 min-w-0">
      <div class="flex flex-wrap items-center gap-2 text-sm">
        <span class="font-bold text-gray-900 dark:text-white">{{ displayName }}</span>
        <span class="text-xs text-gray-400">{{ displayTime }}</span>
        <span v-if="isEdited" class="text-xs text-gray-400 italic">
          （已在 {{ displayUpdatedTime }} 編輯）
        </span>
      </div>

      <p v-if="comment.is_deleted" class="mt-1 text-sm text-gray-400 italic">此留言已刪除</p>

      <CommentForm
        v-else-if="isEditing"
        mode="edit"
        :initial-content="comment.content ?? ''"
        :is-submitting="isSubmitting"
        :on-submit="submitEdit"
        class="mt-2"
        @cancel="cancelEdit"
      />

      <p
        v-else
        class="mt-1 text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words"
      >
        {{ comment.content }}
      </p>

      <div v-if="isOwn && !comment.is_deleted && !isEditing" class="mt-1 flex gap-3">
        <button
          type="button"
          class="text-xs text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400"
          @click="startEdit"
        >
          編輯
        </button>
        <button
          type="button"
          class="text-xs text-gray-400 hover:text-red-500"
          @click="emit('delete')"
        >
          刪除
        </button>
      </div>
    </div>
  </div>
</template>
