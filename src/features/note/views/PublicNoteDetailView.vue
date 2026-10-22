<script setup lang="ts">
import { formatUtcIsoToTpeDateTime } from '@/core/utils/date'
import { usePageSeo } from '@/seo/usePageSeo'
import { getPublicDisplayTags } from '../utils/noteTags'

const { note, isLoading, toc, goBack, handleTocJump, setRenderedHeadings } =
  usePublicNoteDetailPageFlow()

const SEO_DESCRIPTION_MAX_LENGTH = 120

// 導覽文章的內部標籤（guide:*）不對讀者顯示
const displayTags = computed<string[]>(() => getPublicDisplayTags(note.value?.tags))

// 文章載入後以實際標題／內文摘要覆蓋路由預設的「公開文章」（L-047 的純前端部分；爬蟲是否執行 JS
// 取決於對方，完整預渲染見 known-design）。後註冊的 head entry 優先，文章未載入時退回路由預設。
usePageSeo({
  title: () => note.value?.title,
  description: () => {
    const plain = note.value?.content
      ?.replace(/```[\s\S]*?```/g, ' ')
      .replace(/[#>*`_~\-\[\]()!|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    return plain ? plain.slice(0, SEO_DESCRIPTION_MAX_LENGTH) : undefined
  },
})
</script>

<template>
  <div class="max-w-7xl mx-auto pb-24 lg:pb-12">
    <button
      type="button"
      class="mb-6 flex items-center text-sm text-gray-500 hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400 transition-colors"
      @click="goBack"
    >
      <el-icon class="mr-1"><i-ep-back /></el-icon>
      返回公開文章
    </button>

    <BaseLoading :active="isLoading" />

    <div v-if="note && !isLoading" class="flex flex-col lg:flex-row gap-8">
      <article
        class="flex-1 min-w-0 bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 p-6 lg:p-10"
      >
        <header class="mb-8 border-b border-gray-100 dark:border-zinc-800 pb-8">
          <h1
            class="text-3xl lg:text-4xl font-extrabold text-gray-900 dark:text-white mb-4 leading-tight"
          >
            {{ note.title }}
          </h1>

          <div class="flex flex-wrap items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
            <span
              class="font-medium px-2.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300"
            >
              公開
            </span>
            <span v-if="note.author_nickname">作者：{{ note.author_nickname }}</span>
            <span class="flex items-center">
              <el-icon class="mr-1"><i-ep-calendar /></el-icon>
              更新於 {{ formatUtcIsoToTpeDateTime(note.updated_at) }}
            </span>
            <div v-if="displayTags.length" class="flex flex-wrap gap-2">
              <span
                v-for="tag in displayTags"
                :key="tag"
                class="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 px-2.5 py-0.5 rounded-md font-medium"
              >
                #{{ tag.trim() }}
              </span>
            </div>
          </div>
        </header>

        <VditorPreview :content="note.content" @headings-ready="setRenderedHeadings" />

        <!-- 這個元件掛載時會自動開一條 WebSocket 連線監聽這篇筆記的留言即時更新，
             離開這個頁面（元件卸載）時自動關閉；串接細節見 CommentSection.vue -> useNoteComments.ts -->
        <CommentSection :note-id="note.id" />
      </article>

      <aside class="w-full lg:w-62 shrink-0">
        <div class="sticky top-24 space-y-6">
          <NoteDetailSidebar
            :toc="toc"
            :show-edit-actions="false"
            @jump="handleTocJump"
            @goback="goBack"
          />
        </div>
      </aside>
    </div>
  </div>
</template>
