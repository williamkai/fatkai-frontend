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
      theme="indigo"
      btn-label="新筆記"
      @action="handleAction"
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
  </div>
</template>
