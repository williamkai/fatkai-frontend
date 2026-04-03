<script setup lang="ts">
import { noteAPI } from '../api'
import type { NoteRead } from '../types'

const router = useRouter()

const notes = ref<NoteRead[]>([])
const total = ref(0)
const isLoading = ref(false)

const queryParams = reactive({
  page: 1,
  per_page: 12,
  keyword: '',
})

const fetchNotes = async () => {
  isLoading.value = true
  try {
    const res = await noteAPI.list(queryParams)
    if (res.result) {
      notes.value = res.data.items
      total.value = res.data.total
    }
  } catch (error) {
    console.error('Fetch notes error:', error)
    ElMessage.error('載入筆記失敗，請稍後再試')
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
  } catch {}
}

onMounted(fetchNotes)
</script>

<template>
  <div class="space-y-6 pb-10">
    <PageHeader
      title="個人筆記"
      subtitle="捕捉靈感，整理思緒"
      icon="📝"
      theme="purple"
      layout="center"
    />

    <BaseListToolbar
      v-model:keyword="queryParams.keyword"
      placeholder="關鍵字搜尋..."
      :show-view-mode="false"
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
        <NoteCard
          v-for="note in notes"
          :key="note.id"
          :note="note"
          @click="goToDetail(note.id)"
          @delete="confirmDelete"
        />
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

    <button
      @click="handleAction()"
      class="fixed bottom-6 right-4 z-50 w-14 h-14 flex items-center justify-center rounded-full active:scale-95 transition-all duration-300 bg-white/20 dark:bg-zinc-900/20 backdrop-blur-md border border-white/40 dark:border-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.15)] text-gray-700 dark:text-gray-200 hover:bg-white/30 dark:hover:bg-zinc-900/30 hover:shadow-[0_10px_40px_rgba(0,0,0,0.2)]"
    >
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
