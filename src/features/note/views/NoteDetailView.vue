<script setup lang="ts">
import type { NoteRead } from '../types'

const route = useRoute()
const router = useRouter()

const note = ref<NoteRead | null>(null)
const { isLoading, getNote, deleteNote } = useNote()

interface TOCItem {
  level: number
  text: string
}
const toc = ref<TOCItem[]>([])

const extractTOC = (content: string) => {
  const contentWithoutCode = content.replace(/```[\s\S]*?```/g, '')
  const regex = /^(#{1,6})\s+(.+)$/gm
  const headings: TOCItem[] = []
  let match: RegExpExecArray | null

  while ((match = regex.exec(contentWithoutCode)) !== null) {
    if (match[1] && match[2]) {
      headings.push({
        level: match[1].length,
        text: match[2].trim(),
      })
    }
  }
  toc.value = headings
}

const scrollToHeading = (index: number) => {
  const headers = document.querySelectorAll(
    '.vditor-reset h1, .vditor-reset h2, .vditor-reset h3, .vditor-reset h4, .vditor-reset h5, .vditor-reset h6',
  )
  const targetHeader = headers[index]
  if (targetHeader) {
    const offset = 100
    const elementPosition = targetHeader.getBoundingClientRect().top
    const offsetPosition = elementPosition + window.scrollY - offset
    window.scrollTo({
      top: offsetPosition,
      behavior: 'smooth',
    })
  }
}

const fetchNoteData = async () => {
  const id = Number(route.params.id)
  const data = await getNote(id)
  if (data) {
    note.value = data
    extractTOC(data.content)
  } else {
    router.back()
  }
}

const goBack = () => router.push({ name: 'NoteList' })

const goToEdit = () => {
  if (note.value) {
    router.push({ name: 'NoteEdit', params: { id: note.value.id } })
  }
}

const confirmDelete = async () => {
  if (!note.value) return
  const success = await deleteNote(note.value.id)
  if (success) router.push({ name: 'NoteList' })
}

onMounted(fetchNoteData)
</script>

<template>
  <div class="max-w-7xl mx-auto pb-24 lg:pb-12">
    <button
      @click="goBack"
      class="mb-6 flex items-center text-sm text-gray-500 hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400 transition-colors"
    >
      <el-icon class="mr-1"><i-ep-back /></el-icon>
      返回筆記列表
    </button>

    <BaseLoading :active="isLoading" />

    <div v-if="note && !isLoading" class="flex flex-col lg:flex-row gap-8">
      <div
        class="flex-1 min-w-0 bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 p-6 lg:p-10"
      >
        <header class="mb-8 border-b border-gray-100 dark:border-zinc-800 pb-8">
          <h1
            class="text-3xl lg:text-4xl font-extrabold text-gray-900 dark:text-white mb-4 leading-tight"
          >
            {{ note.title }}
          </h1>

          <div class="flex flex-wrap items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
            <span class="flex items-center">
              <el-icon class="mr-1"><i-ep-calendar /></el-icon>
              更新於 {{ new Date(note.updated_at).toLocaleString() }}
            </span>

            <div v-if="note.tags" class="flex flex-wrap gap-2">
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
      </div>

      <aside class="w-full lg:w-62 shrink-0">
        <div class="sticky top-24 space-y-6">
          <NoteDetailSidebar
            :toc="toc"
            @jump="(item) => scrollToHeading(item.id)"
            @goback="goBack"
            @edit="goToEdit"
            @delete="confirmDelete"
          />
        </div>
      </aside>
    </div>
  </div>
</template>
