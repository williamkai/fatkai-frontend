<script setup lang="ts">
import { noteAPI } from '../api'
import type { NoteRead } from '../types'

const route = useRoute()
const router = useRouter()

const note = ref<NoteRead | null>(null)
const isLoading = ref(false)

// --- 目錄 (TOC) 狀態與解析 ---
interface TOCItem {
  level: number
  text: string
}
const toc = ref<TOCItem[]>([])

const extractTOC = (content: string) => {
  // 1. 先過濾掉程式碼區塊，避免誤判註解為標題
  const contentWithoutCode = content.replace(/```[\s\S]*?```/g, '')
  // 2. 匹配 Markdown 標題 (#)
  const regex = /^(#{1,6})\s+(.+)$/gm
  const headings: TOCItem[] = []
  let match: RegExpExecArray | null

  while ((match = regex.exec(contentWithoutCode)) !== null) {
    // 加入型別收窄判斷，確保 match[1] 與 match[2] 都有值
    if (match[1] && match[2]) {
      headings.push({
        level: match[1].length,
        text: match[2].trim(),
      })
    }
  }
  toc.value = headings
}

// --- 捲動至特定標題 ---
const scrollToHeading = (text: string) => {
  // 由於 Vditor 渲染後會是原生的 h1~h6，我們直接用 DOM 尋找對應文字並捲動
  const headers = document.querySelectorAll(
    '.vditor-reset h1, .vditor-reset h2, .vditor-reset h3, .vditor-reset h4, .vditor-reset h5, .vditor-reset h6',
  )
  for (const header of Array.from(headers)) {
    if (header.textContent?.trim() === text) {
      header.scrollIntoView({ behavior: 'smooth', block: 'start' })
      break
    }
  }
}

// --- API 邏輯 ---
const fetchNote = async () => {
  isLoading.value = true
  try {
    const id = Number(route.params.id)
    const res = await noteAPI.getById(id)
    if (res.result) {
      note.value = res.data
      extractTOC(res.data.content)
    }
  } catch (error) {
    console.error('Fetch note error:', error)
    ElMessage.error('無法載入筆記')
    router.back()
  } finally {
    isLoading.value = false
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
  try {
    await ElMessageBox.confirm('確定要永久刪除這則筆記嗎？', '刪除確認', {
      type: 'warning',
      confirmButtonClass: 'el-button--danger',
    })

    const res = await noteAPI.delete(note.value.id)
    if (res) {
      ElMessage.success('筆記已刪除')
      router.push({ name: 'NoteList' })
    }
  } catch {
    // 使用者取消
  }
}

onMounted(fetchNote)
</script>

<template>
  <div class="max-w-7xl mx-auto pb-12">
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
                v-for="tag in note.tags.split(',').filter((t) => t.trim())"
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

      <aside class="w-full lg:w-72 shrink-0">
        <div class="sticky top-24 space-y-6">
          <div
            class="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 p-5 flex gap-3"
          >
            <el-button type="primary" class="flex-1" @click="goToEdit">
              <el-icon class="mr-1"><i-ep-edit /></el-icon> 編輯
            </el-button>
            <el-button type="danger" plain class="flex-1" @click="confirmDelete">
              <el-icon class="mr-1"><i-ep-delete /></el-icon> 刪除
            </el-button>
          </div>

          <div
            v-if="toc.length > 0"
            class="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 p-5"
          >
            <h3 class="font-bold text-gray-900 dark:text-white mb-4 flex items-center">
              <el-icon class="mr-2"><i-ep-reading /></el-icon> 目錄導覽
            </h3>

            <ul class="space-y-2.5 text-sm max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
              <li
                v-for="(item, i) in toc"
                :key="i"
                :style="{ paddingLeft: `${(item.level - 1) * 12}px` }"
                class="border-l-2 border-transparent hover:border-indigo-500 transition-colors"
              >
                <a
                  @click="scrollToHeading(item.text)"
                  class="block cursor-pointer text-gray-600 hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400 truncate pl-2"
                  :title="item.text"
                >
                  {{ item.text }}
                </a>
              </li>
            </ul>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
/* 自訂側邊欄滾動條，保持視覺乾淨 */
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #cbd5e1;
  border-radius: 4px;
}
.dark .custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #475569;
}
</style>
