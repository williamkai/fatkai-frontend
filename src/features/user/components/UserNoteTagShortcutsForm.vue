<script setup lang="ts">
import draggable from 'vuedraggable'
import { SystemModuleCode } from '@/core/types'
import { NOTE_TAG_SHORTCUT_MAX } from '@/features/user/constants/noteTagShortcuts'

const authStore = useAuthStore()
const canEdit = computed(() => authStore.hasModule(SystemModuleCode.NOTE))

const {
  editableTags,
  isSaving,
  loadFailed,
  ensureLoaded,
  loadEditableFromState,
  addEditableTag,
  saveNoteTagShortcuts,
} = useNoteTagShortcutsEditor()

const newTag = ref('')

onMounted(async () => {
  await ensureLoaded()
  loadEditableFromState()
})

const addTag = (): void => {
  const next = addEditableTag(editableTags.value, newTag.value)
  if (!next) return
  editableTags.value = next
  newTag.value = ''
}

const removeTag = (index: number): void => {
  editableTags.value = editableTags.value.filter((_, i) => i !== index)
}

const handleSave = async (): Promise<void> => {
  await saveNoteTagShortcuts(editableTags.value)
}
</script>

<template>
  <div v-if="canEdit">
    <h3 class="text-sm font-bold text-gray-700 dark:text-gray-200 mb-2 text-center">
      筆記標籤快篩
    </h3>
    <p class="text-xs text-gray-400 text-center mb-4">
      在個人筆記清單頁顯示成快篩按鈕，最多 {{ NOTE_TAG_SHORTCUT_MAX }} 個；拖曳
      <el-icon class="align-middle"><i-ep-rank /></el-icon>
      可調整順序
    </p>

    <draggable
      v-model="editableTags"
      :item-key="(tag: string) => tag"
      :disabled="isSaving"
      handle=".tag-drag-handle"
      ghost-class="opacity-40"
      :animation="150"
      tag="div"
      class="flex flex-wrap gap-2 mb-4 min-h-8"
    >
      <template #item="{ element: tag, index }: { element: string; index: number }">
        <span
          class="inline-flex items-center gap-1 pl-1.5 pr-2.5 py-1 rounded-lg bg-gray-100 dark:bg-zinc-800 text-sm font-medium text-gray-700 dark:text-gray-200"
        >
          <span
            class="tag-drag-handle cursor-grab active:cursor-grabbing text-gray-300 dark:text-gray-600 hover:text-gray-400"
          >
            <el-icon><i-ep-rank /></el-icon>
          </span>
          #{{ tag }}
          <button
            type="button"
            class="text-gray-400 hover:text-red-500 transition-colors"
            aria-label="移除"
            @click="removeTag(index)"
          >
            <el-icon><i-ep-close /></el-icon>
          </button>
        </span>
      </template>
    </draggable>

    <div class="flex gap-2 mb-4">
      <el-input
        v-model="newTag"
        maxlength="50"
        placeholder="新增標籤（如：讀書筆記）"
        @keyup.enter="addTag"
      />
      <button
        type="button"
        class="shrink-0 px-4 py-2 rounded-xl bg-gray-100 dark:bg-zinc-800 text-sm font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700 transition-colors"
        @click="addTag"
      >
        新增
      </button>
    </div>

    <p v-if="loadFailed" class="text-xs text-red-500 text-center mb-3">
      偏好設定載入失敗，暫時無法儲存；請重新整理後再試
    </p>

    <div class="flex justify-center">
      <button
        type="button"
        :disabled="isSaving || loadFailed"
        class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all disabled:opacity-50"
        @click="handleSave"
      >
        {{ isSaving ? '儲存中...' : '儲存快篩' }}
      </button>
    </div>
  </div>
  <p v-else class="text-sm text-gray-400 dark:text-gray-500 text-center py-6">
    尚未開通有偏好設定可用的模組
  </p>
</template>
