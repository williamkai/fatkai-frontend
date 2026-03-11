<script setup lang="ts">
import { noteAPI } from '../api'
import type { NoteRead } from '../types'

const router = useRouter()

// --- 狀態 ---
const notes = ref<NoteRead[]>([])
const total = ref(0)
const isLoading = ref(false)

const queryParams = reactive({
  page: 1,
  per_page: 12,
  keyword: '',
})

// --- 邏輯 ---
const fetchNotes = async () => {
  isLoading.value = true
  try {
    const res = await noteAPI.list(queryParams)
    if (res.result) {
      // 對齊 PaginatedData 結構
      notes.value = res.data.items
      total.value = res.data.total
    }
  } catch (error) {
    console.error('Fetch notes error:', error)
  } finally {
    isLoading.value = false
  }
}

const goToDetail = (id: number) => {
  router.push({ name: 'NoteDetail', params: { id } })
}

const handleAction = () => {
  router.push({ name: 'NoteCreate' })
}

const confirmDelete = async (note: NoteRead) => {
  try {
    await ElMessageBox.confirm(`確定要永久刪除「${note.title}」嗎？`, '刪除確認', {
      type: 'warning',
      confirmButtonClass: 'el-button--danger',
    })

    const res = await noteAPI.delete(note.id)
    if (res) {
      ElMessage.success('筆記已刪除')
      fetchNotes()
    }
  } catch {
    // 使用者取消或 API 報錯
  }
}
const getCoverImage = (content: string): string | null => {
  const imgRegex = /!\[.*?\]\((.*?)\)/
  const match = content.match(imgRegex)
  return match?.[1] ?? null
}

/**
 * 清理 Markdown 內容，只保留預覽純文字
 */
const getCleanPreview = (content: string): string => {
  return content
    .replace(/!\[.*?\]\(.*?\)/g, '') // 移除圖片標籤
    .replace(/\[.*?\]\(.*?\)/g, '') // 移除連結標籤
    .replace(/[#*`>_\-]/g, '') // 移除剩餘符號
    .trim()
    .substring(0, 80) // 限制字數
}

onMounted(fetchNotes)
</script>

<template>
  <div class="space-y-6 pb-10">
    <PageHeader
      title="個人筆記"
      subtitle="捕捉靈感，整理思緒"
      icon="📝"
      theme="indigo"
      btn-label="新筆記"
      @action="handleAction"
    />

    <BaseListToolbar
      v-model:keyword="queryParams.keyword"
      placeholder="關鍵字搜尋..."
      @search="fetchNotes"
    />

    <div class="relative min-h-[400px]">
      <BaseLoading :active="isLoading" />

      <BaseEmptyState
        v-if="!isLoading && notes.length === 0"
        title="還沒有任何筆記"
        description="點擊上方按鈕開始撰寫你的第一則靈感"
        action-label="立即撰寫第一則筆記"
        @action="handleAction"
      />
      <div v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
        <BaseCard
          v-for="note in notes"
          :key="note.id"
          class="group hover:ring-2 hover:ring-indigo-500/50 transition-all cursor-pointer flex flex-col h-[320px] overflow-hidden p-0!"
          @click="goToDetail(note.id)"
        >
          <div
            v-if="getCoverImage(note.content)"
            class="h-32 w-full overflow-hidden border-b border-gray-100 dark:border-zinc-800"
          >
            <img
              :src="getCoverImage(note.content)!"
              class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
              alt="cover"
            />
          </div>
          <div v-else class="h-2 bg-indigo-500 w-full"></div>

          <div class="p-5 flex-1 flex flex-col min-w-0">
            <div class="flex justify-between items-start mb-2">
              <h3 class="font-bold text-lg text-gray-900 dark:text-white truncate flex-1">
                {{ note.title }}
              </h3>
              <button
                @click.stop="confirmDelete(note)"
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
                  v-for="tag in note.tags
                    ?.split(',')
                    .slice(0, 2)
                    .filter((t) => t.trim())"
                  :key="tag"
                  class="text-[10px] bg-gray-100 dark:bg-zinc-800 text-gray-500 px-2 py-0.5 rounded-md font-bold whitespace-nowrap"
                >
                  #{{ tag.trim() }}
                </span>
                <span
                  v-if="note.tags && note.tags.split(',').length > 2"
                  class="text-[10px] text-gray-400"
                >
                  ...
                </span>
              </div>
              <span class="text-[10px] text-gray-400 shrink-0">
                {{ note.updated_at.split('T')[0] }}
              </span>
            </div>
          </div>
        </BaseCard>
      </div>

      <div class="mt-10 flex justify-center">
        <BasePagination
          :total="total"
          :page-size="queryParams.per_page"
          v-model:current-page="queryParams.page"
          @change="fetchNotes"
        />
      </div>
    </div>
  </div>
</template>
