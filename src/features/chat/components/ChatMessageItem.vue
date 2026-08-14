<script setup lang="ts">
import { formatUtcIsoToLocalHm } from '@/core/utils/date'
import type { ChatMessageRead } from '../types'

const props = defineProps<{
  message: ChatMessageRead
  isOwn: boolean
}>()

const displayTime = computed((): string => formatUtcIsoToLocalHm(props.message.created_at))
</script>

<template>
  <div class="flex" :class="isOwn ? 'justify-end' : 'justify-start'">
    <div class="max-w-[75%] flex flex-col" :class="isOwn ? 'items-end' : 'items-start'">
      <div class="flex items-center gap-2 mb-1 text-xs text-gray-400">
        <span v-if="!isOwn" class="font-bold text-gray-600 dark:text-gray-300">
          {{ message.display_name ?? '匿名成員' }}
        </span>
        <span>{{ displayTime }}</span>
      </div>
      <div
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
    </div>
  </div>
</template>
