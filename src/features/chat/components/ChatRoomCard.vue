<script setup lang="ts">
import type { ChatRoomListItemRead } from '../types'

defineProps<{
  room: ChatRoomListItemRead
}>()

const emit = defineEmits<{
  (e: 'click'): void
}>()
</script>

<template>
  <BaseCard
    class="group hover:ring-2 hover:ring-indigo-500/50 transition-all cursor-pointer flex flex-col p-5"
    role="button"
    tabindex="0"
    :aria-label="`進入聊天室：${room.name}`"
    @click="emit('click')"
    @keydown.enter.prevent="emit('click')"
    @keydown.space.prevent="emit('click')"
  >
    <div class="flex justify-between items-start gap-2 mb-3">
      <h3 class="font-bold text-lg text-gray-900 dark:text-white truncate flex-1">
        {{ room.name }}
      </h3>
      <span
        v-if="room.is_public"
        class="shrink-0 text-[10px] font-bold uppercase tracking-wide bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-md"
      >
        公開
      </span>
      <span
        v-else
        class="shrink-0 text-[10px] font-bold uppercase tracking-wide bg-gray-100 dark:bg-zinc-800 text-gray-500 px-2 py-0.5 rounded-md flex items-center gap-1"
      >
        <el-icon><i-ep-lock /></el-icon>
        需密碼
      </span>
    </div>

    <div class="mt-auto flex items-center gap-4 text-xs text-gray-400">
      <span class="flex items-center gap-1">
        <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
        {{ room.online_count }} 人在線
      </span>
      <span>累計 {{ room.member_count }} 位成員</span>
    </div>
  </BaseCard>
</template>
