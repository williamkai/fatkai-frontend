<script setup lang="ts">
import { formatUtcIsoToLocalHm } from '@/core/utils/date'
import ChatMessageInput from './ChatMessageInput.vue'
import type { ChatMessageRead } from '../types'

const props = withDefaults(
  defineProps<{
    message: ChatMessageRead
    isOwn: boolean
    canEdit?: boolean
    canDelete?: boolean
    isSubmitting?: boolean
    /** 儲存編輯：resolve true 才關閉編輯框；false 保留編輯內容讓使用者修正或重試（S36） */
    submitUpdate: (content: string) => Promise<boolean>
  }>(),
  { canEdit: false, canDelete: false, isSubmitting: false },
)

const emit = defineEmits<{
  (e: 'delete'): void
}>()

const isEditing = ref(false)

const displayTime = computed((): string => formatUtcIsoToLocalHm(props.message.created_at))

const isEdited = computed((): boolean => {
  return !props.message.is_deleted && props.message.updated_at !== props.message.created_at
})

const startEdit = (): void => {
  isEditing.value = true
}

const cancelEdit = (): void => {
  isEditing.value = false
}

const submitEdit = async (content: string): Promise<boolean> => {
  const ok = await props.submitUpdate(content)
  if (ok) isEditing.value = false
  return ok
}
</script>

<template>
  <div class="flex" :class="isOwn ? 'justify-end' : 'justify-start'">
    <div class="max-w-[75%] flex flex-col" :class="isOwn ? 'items-end' : 'items-start'">
      <div class="flex items-center gap-2 mb-1 text-xs text-gray-400">
        <span v-if="!isOwn" class="font-bold text-gray-600 dark:text-gray-300">
          {{ message.display_name ?? '匿名成員' }}
        </span>
        <span>{{ displayTime }}</span>
        <span v-if="isEdited" class="italic">（已編輯）</span>
      </div>

      <ChatMessageInput
        v-if="isEditing"
        mode="edit"
        :initial-content="message.content ?? ''"
        :disabled="isSubmitting"
        class="w-full"
        :on-submit="submitEdit"
        @cancel="cancelEdit"
      />

      <div
        v-else
        class="rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap break-words"
        :class="
          message.is_deleted
            ? 'bg-gray-100 dark:bg-zinc-800 text-gray-400 italic'
            : isOwn
              ? 'bg-indigo-600 text-white'
              : 'bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-white'
        "
      >
        {{ message.is_deleted ? '此訊息已刪除' : message.content }}
      </div>

      <div v-if="!isEditing && (canEdit || canDelete)" class="mt-1 flex gap-3">
        <button
          v-if="canEdit"
          type="button"
          class="text-xs text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400"
          @click="startEdit"
        >
          編輯
        </button>
        <button
          v-if="canDelete"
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
