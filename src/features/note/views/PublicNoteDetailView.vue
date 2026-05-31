<script setup lang="ts">
import type { NotePublicRead } from '../types'

const route = useRoute()
const router = useRouter()

const note = ref<NotePublicRead | null>(null)
const { isLoading, getPublicNote } = usePublicNote()
const { toc, extractFromMarkdown, scrollToHeading } = useNoteMarkdownToc()

const fetchNoteData = async () => {
  const id = Number(route.params.id)
  const data = await getPublicNote(id)
  if (data) {
    note.value = data
    extractFromMarkdown(data.content)
  } else {
    router.push({ name: 'PublicNoteList' })
  }
}

const goBack = () => router.push({ name: 'PublicNoteList' })

watch(() => route.params.id, fetchNoteData)

onMounted(fetchNoteData)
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
              更新於 {{ new Date(note.updated_at).toLocaleString() }}
            </span>
            <div v-if="note.tags?.length" class="flex flex-wrap gap-2">
              <span
                v-for="tag in note.tags"
                :key="tag"
                class="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 px-2.5 py-0.5 rounded-md font-medium"
              >
                #{{ tag.trim() }}
              </span>
            </div>
          </div>
        </header>

        <VditorPreview :content="note.content" />
      </article>

      <aside class="w-full lg:w-62 shrink-0">
        <div class="sticky top-24 space-y-6">
          <NoteDetailSidebar
            :toc="toc"
            :show-edit-actions="false"
            @jump="(item) => scrollToHeading(item.id)"
            @goback="goBack"
          />
        </div>
      </aside>
    </div>
  </div>
</template>
