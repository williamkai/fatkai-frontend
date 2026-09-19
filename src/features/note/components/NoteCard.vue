<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { NOTE_VISIBILITY_STATE_META } from '../constants/noteVisibility'
import type { NoteListRead, NotePublicListRead } from '../types'

const props = withDefaults(
  defineProps<{
    note: NoteListRead | NotePublicListRead
    to: RouteLocationRaw
    showDelete?: boolean
  }>(),
  { showDelete: true },
)

const emit = defineEmits<{
  (e: 'delete', note: NoteListRead | NotePublicListRead): void
}>()
</script>

<template>
  <RouterLink :to="props.to" class="group block" :aria-label="`查看筆記：${note.title}`">
    <BaseCard
      class="hover:ring-2 hover:ring-indigo-500/50 transition-all cursor-pointer flex flex-col h-80 overflow-hidden p-0!"
    >
      <div
        v-if="note.cover_image_url"
        class="h-32 w-full overflow-hidden border-b border-gray-100 dark:border-zinc-800"
      >
        <img
          :src="note.cover_image_url"
          class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
          :alt="`${note.title}封面`"
        />
      </div>
      <div v-else class="h-2 bg-indigo-500 w-full"></div>

      <div class="p-5 flex-1 flex flex-col min-w-0">
        <div class="flex justify-between items-start mb-2 gap-2">
          <h3 class="font-bold text-lg text-gray-900 dark:text-white truncate flex-1">
            {{ note.title }}
          </h3>
          <span
            v-if="note.visibility !== 'private'"
            class="shrink-0 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md"
            :class="NOTE_VISIBILITY_STATE_META[note.visibility].badgeClass"
          >
            {{ NOTE_VISIBILITY_STATE_META[note.visibility].label }}
          </span>
          <button
            v-if="props.showDelete"
            type="button"
            :aria-label="`刪除筆記：${note.title}`"
            @click.stop.prevent="emit('delete', note)"
            class="ml-2 p-1 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <el-icon><i-ep-delete /></el-icon>
          </button>
        </div>

        <p class="text-sm text-gray-500 dark:text-gray-400 line-clamp-3 leading-relaxed mb-4">
          {{ note.content_preview }}
        </p>

        <div
          class="mt-auto pt-3 border-t border-gray-50 dark:border-zinc-800 flex items-center justify-between"
        >
          <div class="flex gap-1 overflow-hidden">
            <span
              v-for="tag in note.tags?.slice(0, 2)"
              :key="tag"
              class="text-[10px] bg-gray-100 dark:bg-zinc-800 text-gray-500 px-2 py-0.5 rounded-md font-bold whitespace-nowrap"
            >
              #{{ tag.trim() }}
            </span>
            <span v-if="note.tags && note.tags.length > 2" class="text-[10px] text-gray-400">
              ...
            </span>
          </div>
          <span class="text-[10px] text-gray-400 shrink-0">
            {{ note.updated_at.split('T')[0] }}
          </span>
        </div>
      </div>
    </BaseCard>
  </RouterLink>
</template>
