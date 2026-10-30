<script setup lang="ts">
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import type { RouteLocationRaw } from 'vue-router'
import { NOTE_VISIBILITY_STATE_META } from '../constants/noteVisibility'
import type { NoteListRead, NotePublicListRead } from '../types'
import { getPublicDisplayTags } from '../utils/noteTags'

const props = withDefaults(
  defineProps<{
    note: NoteListRead | NotePublicListRead
    to: RouteLocationRaw
    showDelete?: boolean
    /** 公開列表使用：隱藏導覽文章的內部標籤（guide:*） */
    hideGuideTags?: boolean
  }>(),
  { showDelete: true, hideGuideTags: false },
)

const emit = defineEmits<{
  (e: 'delete', note: NoteListRead | NotePublicListRead): void
}>()

const displayTags = computed<string[]>(() =>
  props.hideGuideTags ? getPublicDisplayTags(props.note.tags) : (props.note.tags ?? []),
)
</script>

<template>
  <!-- 刪除按鈕與連結同層（連結內不可包含互動元素），以絕對定位疊在卡片右上角 -->
  <div class="group relative">
    <RouterLink :to="props.to" class="block" :aria-label="`查看筆記：${note.title}`">
      <BaseCard
        class="hover:ring-2 hover:ring-indigo-500/50 transition-all cursor-pointer flex flex-col h-80 overflow-hidden p-0!"
      >
        <div
          v-if="note.cover_image_url"
          class="h-32 w-full overflow-hidden border-b border-gray-100 dark:border-zinc-800"
        >
          <img
            loading="lazy"
            decoding="async"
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
          </div>

          <p class="text-sm text-gray-500 dark:text-gray-400 line-clamp-3 leading-relaxed mb-4">
            {{ note.content_preview }}
          </p>

          <div
            class="mt-auto pt-3 border-t border-gray-50 dark:border-zinc-800 flex items-center justify-between"
          >
            <div class="flex gap-1 overflow-hidden">
              <span
                v-for="tag in displayTags.slice(0, 2)"
                :key="tag"
                class="text-[10px] bg-gray-100 dark:bg-zinc-800 text-gray-500 px-2 py-0.5 rounded-md font-bold whitespace-nowrap"
              >
                #{{ tag.trim() }}
              </span>
              <span v-if="displayTags.length > 2" class="text-[10px] text-gray-400"> ... </span>
            </div>
            <span class="text-[10px] text-gray-400 shrink-0">
              {{ toTpeCalendarDateYmd(note.updated_at) }}
            </span>
          </div>
        </div>
      </BaseCard>
    </RouterLink>
    <button
      v-if="props.showDelete"
      type="button"
      :aria-label="`刪除筆記：${note.title}`"
      class="absolute right-3 top-3 z-10 rounded-md bg-white/80 p-1 text-gray-400 opacity-0 transition-opacity hover:text-red-500 focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 dark:bg-zinc-900/80"
      @click="emit('delete', note)"
    >
      <el-icon><i-ep-delete /></el-icon>
    </button>
  </div>
</template>
