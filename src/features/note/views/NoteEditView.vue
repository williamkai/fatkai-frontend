<script setup lang="ts">
import { noteAPI } from '../api'
import type { NoteUpdate, NoteCreate } from '../types'

const route = useRoute()
const router = useRouter()
const noteId = route.params.id ? Number(route.params.id) : null
const isEditMode = computed(() => !!noteId)

const isLoading = ref(false)
const isSaving = ref(false)
const form = reactive({
  title: '',
  content: '',
  tags: '',
})

const loadInitialData = async () => {
  if (!noteId) return
  isLoading.value = true
  try {
    const res = await noteAPI.getById(noteId)
    if (res.result) {
      form.title = res.data.title
      form.content = res.data.content
      form.tags = Array.isArray(res.data.tags) ? res.data.tags.join(', ') : ''

      await nextTick()
    }
  } catch {
    ElMessage.error('讀取筆記失敗')
    router.back()
  } finally {
    isLoading.value = false
  }
}

const handleSave = async () => {
  if (!form.title.trim() || !form.content.trim()) {
    return ElMessage.warning('標題與內容為必填')
  }

  isSaving.value = true
  try {
    const formattedTags =
      typeof form.tags === 'string'
        ? form.tags
            .split(/[,，]/) // 同時支援中英文逗號
            .map((t) => t.trim())
            .filter((t) => t !== '')
        : []

    if (isEditMode.value && noteId) {
      const updateData: NoteUpdate = { ...form, tags: formattedTags }
      await noteAPI.update(noteId, updateData)
      ElMessage.success('變更已儲存')
      router.push({ name: 'NoteDetail', params: { id: noteId } })
    } else {
      const createData: NoteCreate = { ...form, tags: formattedTags }
      const res = await noteAPI.create(createData)
      ElMessage.success('筆記建立成功')
      router.push({ name: 'NoteDetail', params: { id: res.data.id } })
    }
  } catch (error) {
    console.error('Save error:', error)
  } finally {
    isSaving.value = false
  }
}

onMounted(loadInitialData)
</script>

<template>
  <div class="max-w-5xl mx-auto space-y-6">
    <div
      class="flex items-center justify-between sticky top-0 bg-gray-50/80 dark:bg-zinc-950/80 backdrop-blur-md z-40 py-4 px-2"
    >
      <button
        @click="router.back()"
        class="text-gray-400 hover:text-gray-600 font-bold flex items-center gap-1 transition-colors"
      >
        <el-icon><i-ep-close /></el-icon> 放棄更改
      </button>

      <div class="flex items-center gap-4">
        <span v-if="isSaving" class="text-xs text-indigo-500 animate-pulse font-bold"
          >同步中...</span
        >
        <button
          @click="handleSave"
          :disabled="isSaving"
          class="px-8 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black rounded-2xl shadow-xl shadow-indigo-500/30 transition-all active:scale-95"
        >
          {{ isEditMode ? '儲存更新' : '發佈靈感' }}
        </button>
      </div>
    </div>

    <BaseLoading :active="isLoading" />

    <div v-if="!isLoading" class="space-y-6 animate-fade-in px-2">
      <div class="title-container">
        <el-input
          v-model="form.title"
          placeholder="在此輸入震撼人心的標題..."
          class="huge-title-input"
          autofocus
        />
      </div>

      <BaseCard class="p-2! border-none! shadow-none!">
        <VditorEditor v-model="form.content" />
      </BaseCard>

      <div
        class="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-gray-100 dark:border-zinc-800 flex items-center gap-4"
      >
        <div
          class="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-500 shrink-0"
        >
          <el-icon :size="20"><i-ep-edit-pen /></el-icon>
        </div>
        <div class="flex-1">
          <label class="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1"
            >Tags (以逗號分隔)</label
          >
          <el-input
            v-model="form.tags"
            placeholder="例如: 想法, 專案開發, 讀書心得"
            variant="plain"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.huge-title-input :deep(.el-input__inner) {
  font-size: 3.5rem;
  font-weight: 900;
  height: auto;
  line-height: 1.1;
  padding: 0;
  color: var(--el-text-color-primary);
}

.huge-title-input :deep(.el-input__wrapper) {
  background: transparent !important;
  box-shadow: none !important;
  padding: 0;
}

@media (max-width: 768px) {
  .huge-title-input :deep(.el-input__inner) {
    font-size: 2.2rem;
  }
}
</style>
