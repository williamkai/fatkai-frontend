<script setup lang="ts">
import { noteAPI } from '../api'
import type { NoteRead } from '../types'
import Vditor from 'vditor'

const route = useRoute()
const router = useRouter()
const noteId = Number(route.params.id)
const themeStore = useThemeStore()
// --- 狀態 ---
const note = ref<NoteRead | null>(null)
const isLoading = ref(true)
const previewRef = ref<HTMLDivElement | null>(null)
// --- 邏輯 ---
const renderMarkdown = (content: string) => {
  if (!previewRef.value) return

  Vditor.preview(previewRef.value, content, {
    // 2. 根據目前主題決定 Vditor 模式
    mode: themeStore.isDark ? 'dark' : 'light',
    anchor: 1,
    hljs: { style: themeStore.isDark ? 'dracula' : 'github' },
    markdown: { toc: true },
  })
}

const fetchNoteDetail = async () => {
  isLoading.value = true
  try {
    const res = await noteAPI.getById(noteId)
    if (res.result) {
      note.value = res.data
      nextTick(() => {
        renderMarkdown(res.data.content)
      })
    }
  } catch (error) {
    console.error('Load note error:', error)
    router.push({ name: 'NoteList' })
  } finally {
    isLoading.value = false
  }
}

// 3. 監聽主題切換：當切換深淺色時，自動重新渲染 Markdown 樣式
watch(
  () => themeStore.isDark,
  () => {
    if (note.value) {
      renderMarkdown(note.value.content)
    }
  },
)

onMounted(fetchNoteDetail)
</script>

<template>
  <div class="max-w-4xl mx-auto pb-20">
    <nav
      class="flex items-center justify-between py-6 sticky top-0 bg-gray-50/90 dark:bg-zinc-950/90 backdrop-blur-md z-40 px-2"
    >
      <button
        @click="router.push({ name: 'NoteList' })"
        class="group flex items-center gap-2 text-gray-500 font-bold transition-colors hover:text-indigo-600"
      >
        <div
          class="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 group-hover:border-indigo-100 transition-all"
        >
          <el-icon><i-ep-arrow-left /></el-icon>
        </div>
        <span>返回清單</span>
      </button>

      <div class="flex gap-2">
        <button
          @click="router.push({ name: 'NoteEdit', params: { id: noteId } })"
          class="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl shadow-lg shadow-indigo-500/20 transition-all active:scale-95 flex items-center gap-2"
        >
          <el-icon><i-ep-edit-pen /></el-icon> 編輯
        </button>
      </div>
    </nav>

    <BaseLoading :active="isLoading" text="正在解密靈感..." />

    <article v-if="note" class="animate-fade-in px-2">
      <header class="mb-10 space-y-4">
        <h1 class="text-5xl font-black text-gray-900 dark:text-white leading-tight">
          {{ note.title }}
        </h1>

        <div
          class="flex flex-wrap items-center gap-4 text-xs text-gray-400 font-bold border-b border-gray-100 dark:border-zinc-800 pb-8"
        >
          <div class="flex items-center gap-1.5">
            <el-icon><i-ep-calendar /></el-icon>
            {{ note.created_at.split('T')[0] }}
          </div>
          <div class="flex items-center gap-1.5">
            <el-icon><i-ep-timer /></el-icon>
            {{ note.updated_at.split('T')[0] }} 更新
          </div>
          <div class="flex gap-1.5 ml-auto">
            <span
              v-for="tag in note.tags?.split(',').filter((t) => t.trim())"
              :key="tag"
              class="bg-indigo-50 dark:bg-indigo-900/20 text-indigo-500 px-2 py-1 rounded-lg"
            >
              #{{ tag.trim() }}
            </span>
          </div>
        </div>
      </header>

      <div ref="previewRef" class="markdown-body custom-viewer"></div>
    </article>
  </div>
</template>

<style scoped>
:deep(.markdown-body) {
  background: transparent !important;
  color: inherit !important;
  font-size: 1.15rem;
  line-height: 1.85;
}

/* 自定義 Vditor 預覽樣式 */
.custom-viewer :deep(h1),
.custom-viewer :deep(h2) {
  border-bottom: 2px solid var(--el-color-indigo-light-9);
  padding-bottom: 0.5rem;
  margin-top: 2.5rem;
  font-weight: 800;
}
</style>
