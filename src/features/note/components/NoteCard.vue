<script setup lang="ts">
import type { NoteRead } from '../types'

const props = withDefaults(
  defineProps<{
    note: NoteRead
    showDelete?: boolean
  }>(),
  { showDelete: true },
)

const emit = defineEmits<{
  (e: 'click'): void
  (e: 'delete', note: NoteRead): void
}>()

const getCoverImage = (content: string): string | null => {
  const imgRegex = /!\[.*?\]\((.*?)\)/
  const match = content.match(imgRegex)
  return match?.[1] ?? null
}

const coverImage = computed(() => getCoverImage(props.note.content))

const getCleanPreview = (content: string): string => {
  return content
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[.*?\]\(.*?\)/g, '')
    .replace(/[#*`>_\-]/g, '')
    .trim()
    .substring(0, 80)
}
</script>

<template>
  <BaseCard
    class="group hover:ring-2 hover:ring-indigo-500/50 transition-all cursor-pointer flex flex-col h-80 overflow-hidden p-0!"
    @click="emit('click')"
  >
    <div
      v-if="coverImage"
      class="h-32 w-full overflow-hidden border-b border-gray-100 dark:border-zinc-800"
    >
      <img
        :src="coverImage"
        class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
        alt="cover"
      />
    </div>
    <div v-else class="h-2 bg-indigo-500 w-full"></div>

    <div class="p-5 flex-1 flex flex-col min-w-0">
      <div class="flex justify-between items-start mb-2 gap-2">
        <h3 class="font-bold text-lg text-gray-900 dark:text-white truncate flex-1">
          {{ note.title }}
        </h3>
        <span
          v-if="note.visibility === 'public'"
          class="shrink-0 text-[10px] font-bold uppercase tracking-wide bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-md"
        >
          公開
        </span>
        <button
          v-if="props.showDelete"
          @click.stop="emit('delete', note)"
          class="ml-2 p-1 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <el-icon><i-ep-delete /></el-icon>
        </button>
      </div>

      <p class="text-sm text-gray-500 dark:text-gray-400 line-clamp-3 leading-relaxed mb-4">
        {{ getCleanPreview(note.content) }}
      </p>

      <div
        class="mt-auto pt-3 border-t border-gray-50 dark:border-zinc-800 flex items-center justify-between"
      >
        <div class="flex gap-1 overflow-hidden">
          <span
            v-for="tag in note.tags"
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
</template>
